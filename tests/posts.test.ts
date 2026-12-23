import request from "supertest";
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { createApp } from "../src/app.ts";
import { Post } from "../src/models/Post.ts";
import { User } from "../src/models/User.ts";
import { hashPassword } from "../src/utils/password.ts";

const app = createApp();

const POSTS = "/api/1.0/profile/posts";
const UNKNOWN_ID = "0123456789abcdef01234567";
const PASSWORD = "password1";

type Agent = ReturnType<typeof request.agent>;
type Item = { id: string; postText: string; likesCount: number; likedByMe: boolean };

let passwordHash: string;
let alex: Agent;
let kate: Agent;
let alexId: string;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(async () => {
  const [a] = await User.insertMany(
    ["alex", "kate"].map((login) => ({
      login,
      email: `${login}@example.com`,
      passwordHash,
    })),
  );
  alexId = a!.id;

  [alex, kate] = [request.agent(app), request.agent(app)];
  await Promise.all(
    [
      [alex, "alex"],
      [kate, "kate"],
    ].map(([agent, login]) =>
      (agent as Agent)
        .post("/api/1.0/auth/login")
        .send({ email: `${login}@example.com`, password: PASSWORD }),
    ),
  );
});

const createPost = async (postText: string, agent = alex) =>
  (await agent.post(POSTS).send({ postText })).body.data.post as Item;

const getPosts = (query = "", agent: Agent | ReturnType<typeof request> = alex) =>
  agent.get(`/api/1.0/profile/${alexId}/posts${query}`);

describe("Creating posts", () => {
  test("returns the post in the front end's format", async () => {
    const response = await alex.post(POSTS).send({ postText: "  Hello  " });

    expect(response.body).toEqual({
      data: {
        post: {
          id: expect.any(String),
          postText: "Hello",
          likesCount: 0,
          likedByMe: false,
          addedAt: expect.any(String),
        },
      },
      resultCode: 0,
      messages: [],
    });
  });

  test.each([
    ["empty text", " ", "Post text is required"],
    ["text over 1000 characters", "a".repeat(1001), "Post text must be at most 1000 characters"],
  ])("rejects %s", async (_name, postText, error) => {
    const response = await alex.post(POSTS).send({ postText });

    expect(response.status).toBe(200);
    expect(response.body.messages).toEqual([error]);
    expect(await Post.countDocuments()).toBe(0);
  });
});

describe("Reading posts", () => {
  test("lists a user's posts, newest first, to anyone", async () => {
    for (const text of ["first", "second", "third"]) await createPost(text);
    await createPost("Kate's post", kate);

    const page1 = await getPosts("?count=2", request(app));
    const page2 = await getPosts("?count=2&page=2", request(app));
    const texts = (response: request.Response) =>
      response.body.items.map((item: Item) => item.postText);

    expect(texts(page1)).toEqual(["third", "second"]);
    expect(texts(page2)).toEqual(["first"]);
    expect(page1.body.totalCount).toBe(3);
    expect(page1.body.error).toBeNull();
  });

  test("returns 404 for an unknown user and an error for invalid paging", async () => {
    expect((await request(app).get(`/api/1.0/profile/${UNKNOWN_ID}/posts`)).status).toBe(404);
    expect((await getPosts("?count=0")).body.error).toBe(
      "Count must be a whole number from 1 to 100",
    );
  });
});

describe("Likes", () => {
  test("count each user once and show whether you liked the post", async () => {
    const { id } = await createPost("Like me");
    await kate.put(`${POSTS}/${id}/like`);
    await kate.put(`${POSTS}/${id}/like`);
    await alex.put(`${POSTS}/${id}/like`);

    const item = async (agent: Agent | ReturnType<typeof request>) =>
      (await getPosts("", agent)).body.items[0];
    expect(await item(kate)).toMatchObject({ likesCount: 2, likedByMe: true });
    expect(await item(request(app))).toMatchObject({ likesCount: 2, likedByMe: false });

    const unlike = await kate.delete(`${POSTS}/${id}/like`);
    expect(unlike.body.resultCode).toBe(0);
    expect((await kate.delete(`${POSTS}/${id}/like`)).body.resultCode).toBe(0);
    expect(await item(kate)).toMatchObject({ likesCount: 1, likedByMe: false });
  });

  test("simultaneous likes are counted once", async () => {
    const { id } = await createPost("Popular");
    await Promise.all(Array.from({ length: 5 }, () => kate.put(`${POSTS}/${id}/like`)));

    expect((await Post.findById(id))?.likes).toHaveLength(1);
  });

  test("return 404 for unknown posts", async () => {
    for (const id of [UNKNOWN_ID, "undefined"]) {
      expect((await kate.put(`${POSTS}/${id}/like`)).status).toBe(404);
      expect((await kate.delete(`${POSTS}/${id}/like`)).status).toBe(404);
    }
  });
});

describe("Deleting posts", () => {
  test("the author can delete a post", async () => {
    const { id } = await createPost("Oops");

    expect((await alex.delete(`${POSTS}/${id}`)).body.resultCode).toBe(0);
    expect((await getPosts()).body.items).toEqual([]);
  });

  test("others get 404 and the post stays", async () => {
    const { id } = await createPost("Mine");
    const response = await kate.delete(`${POSTS}/${id}`);

    expect(response.status).toBe(404);
    expect(response.body.messages).toEqual(["Post not found"]);
    expect(await Post.countDocuments()).toBe(1);
  });
});

describe("Access", () => {
  test("guests can't create, delete or like posts", async () => {
    const { id } = await createPost("Hi");
    const guest = request(app);

    for (const response of [
      await guest.post(POSTS).send({ postText: "Spam" }),
      await guest.delete(`${POSTS}/${id}`),
      await guest.put(`${POSTS}/${id}/like`),
      await guest.delete(`${POSTS}/${id}/like`),
    ]) {
      expect(response.status).toBe(401);
    }
    expect(await Post.countDocuments()).toBe(1);
  });
});
