import request from "supertest";
import { beforeEach, describe, expect, test } from "vitest";
import { createApp } from "../src/app.ts";
import { Follow } from "../src/models/Follow.ts";
import { User } from "../src/models/User.ts";
import {
  addDemoUsers,
  DEMO_PASSWORD,
  DEMO_USERS_COUNT,
} from "../src/scripts/demoUsers.ts";

const app = createApp();

const USERS = "/api/1.0/users";
const FOLLOW = "/api/1.0/follow";
const UNKNOWN_ID = "0123456789abcdef01234567";

type Item = { id: string; name: string; followed: boolean };

let agent: ReturnType<typeof request.agent>;
let userId: string;
let otherIds: string[];

beforeEach(async () => {
  agent = request.agent(app);
  const user = { email: "alex@example.com", login: "alex", password: "password1" };
  const response = await agent.post("/api/1.0/auth/register").send(user);
  userId = response.body.data.userId;
  await agent.post("/api/1.0/auth/login").send(user);

  const others = await User.insertMany(
    ["user1", "user2", "user3"].map((login) => ({
      login,
      email: `${login}@example.com`,
      passwordHash: "x",
    })),
  );
  otherIds = others.map((other) => other.id);
});

const getFollowedIds = async (client = agent) => {
  const response = await client.get(USERS);
  return response.body.items
    .filter((item: Item) => item.followed)
    .map((item: Item) => item.id);
};

describe("Users list", () => {
  test("returns users in the format of the front end", async () => {
    const response = await request(app).get(`${USERS}?page=1&count=1`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      items: [
        {
          id: otherIds[2],
          name: "user3",
          status: null,
          photos: { small: null, large: null },
          followed: false,
        },
      ],
      totalCount: 4,
      error: null,
    });
  });

  test("splits users into pages without gaps or repeats", async () => {
    const names = [];
    for (const page of [1, 2, 3]) {
      const response = await request(app).get(`${USERS}?page=${page}&count=2`);
      names.push(response.body.items.map((item: Item) => item.name));
    }

    expect(names).toEqual([["user3", "user2"], ["user1", "alex"], []]);
  });

  test("includes the signed-in user, who isn't marked as followed", async () => {
    const response = await agent.get(USERS);

    expect(response.body.totalCount).toBe(4);
    expect(response.body.items).toContainEqual(
      expect.objectContaining({ id: userId, followed: false }),
    );
  });

  test("returns the status, or null if it's empty", async () => {
    await User.updateOne({ _id: otherIds[0] }, { status: "Busy" });
    const response = await request(app).get(USERS);
    const statuses = response.body.items.map(
      (item: Item & { status: string | null }) => item.status,
    );

    expect(statuses).toEqual([null, null, "Busy", null]);
  });

  test("searches names, ignoring letter case and special characters", async () => {
    await User.updateOne({ _id: otherIds[0] }, { fullName: "Anna Novak" });
    await User.updateOne({ _id: otherIds[1] }, { fullName: "Boris (Admin)" });
    const search = async (term: string) => {
      const response = await request(app).get(USERS).query({ term });
      return response.body.items.map((item: Item) => item.name);
    };

    expect(await search("NOVAK")).toEqual(["Anna Novak"]);
    expect(await search("(admin)")).toEqual(["Boris (Admin)"]);
    expect(await search(".*")).toEqual([]);
    expect(await search("")).toHaveLength(4);
  });

  test("filters by following and counts only matching users", async () => {
    await agent.post(`${FOLLOW}/${otherIds[0]}`);
    const ids = async (friend: string, client = agent) => {
      const response = await client.get(USERS).query({ friend, count: 1 });
      return [response.body.totalCount, response.body.items.length];
    };

    expect(await ids("true")).toEqual([1, 1]);
    expect(await ids("false")).toEqual([3, 1]);
    // Guests follow no one.
    expect(await ids("true", request.agent(app))).toEqual([0, 0]);
    expect(await ids("false", request.agent(app))).toEqual([4, 1]);
  });

  test("combines search and following filters", async () => {
    await agent.post(`${FOLLOW}/${otherIds[0]}`);
    await agent.post(`${FOLLOW}/${otherIds[1]}`);
    const response = await agent
      .get(USERS)
      .query({ friend: "true", term: "user2" });

    expect(response.body.items.map((item: Item) => item.id)).toEqual([
      otherIds[1],
    ]);
  });

  test.each([
    ["page=0", "Page must be a whole number from 1 to 1000000"],
    ["page=abc", "Page must be a whole number from 1 to 1000000"],
    ["page=1.5", "Page must be a whole number from 1 to 1000000"],
    ["count=0", "Count must be a whole number from 1 to 100"],
    ["count=101", "Count must be a whole number from 1 to 100"],
    ["friend=yes", "Friend must be true or false"],
    ["term=a&term=b", "Term must be a string"],
  ])("rejects %s", async (query, error) => {
    const response = await request(app).get(`${USERS}?${query}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [], totalCount: 0, error });
  });
});

describe("Following", () => {
  test("follows and unfollows a user", async () => {
    const response = await agent.post(`${FOLLOW}/${otherIds[0]}`).send({});
    expect(response.body).toEqual({ data: {}, resultCode: 0, messages: [] });
    expect(await getFollowedIds()).toEqual([otherIds[0]]);
    // Other people's lists don't change.
    expect(await getFollowedIds(request.agent(app))).toEqual([]);

    const unfollow = await agent.delete(`${FOLLOW}/${otherIds[0]}`);
    expect(unfollow.body.resultCode).toBe(0);
    expect(await getFollowedIds()).toEqual([]);
  });

  test("checks whether the user is followed", async () => {
    const path = `${FOLLOW}/${otherIds[0]}`;
    expect((await agent.get(path)).body).toBe(false);

    await agent.post(path);
    const response = await agent.get(path);
    expect(response.status).toBe(200);
    expect(response.body).toBe(true);
  });

  test("repeated and simultaneous requests are harmless", async () => {
    const path = `${FOLLOW}/${otherIds[0]}`;
    const follows = await Promise.all(
      Array.from({ length: 10 }, () => agent.post(path)),
    );
    expect(follows.map(({ body }) => body.resultCode)).toEqual(Array(10).fill(0));
    expect(await Follow.countDocuments()).toBe(1);

    await agent.delete(path);
    expect((await agent.delete(path)).body.resultCode).toBe(0);
  });

  test("users can't follow themselves", async () => {
    const response = await agent.post(`${FOLLOW}/${userId}`);

    expect(response.status).toBe(200);
    expect(response.body.messages).toEqual(["You can't follow yourself"]);
    expect(await Follow.countDocuments()).toBe(0);
  });

  test.each([UNKNOWN_ID, "undefined"])("returns 404 for id %s", async (id) => {
    expect((await agent.get(`${FOLLOW}/${id}`)).status).toBe(404);
    expect((await agent.post(`${FOLLOW}/${id}`)).status).toBe(404);
    expect((await agent.delete(`${FOLLOW}/${id}`)).status).toBe(404);
  });

  test("guests can't follow or unfollow", async () => {
    const path = `${FOLLOW}/${otherIds[0]}`;

    expect((await request(app).get(path)).status).toBe(401);
    expect((await request(app).post(path)).status).toBe(401);
    expect((await request(app).delete(path)).status).toBe(401);
  });
});

describe("Demo users", () => {
  test("are added once and can sign in", async () => {
    expect(await addDemoUsers()).toBe(DEMO_USERS_COUNT);
    expect(await addDemoUsers()).toBe(0);

    const response = await request(app)
      .post("/api/1.0/auth/login")
      .send({ email: "demo1@example.com", password: DEMO_PASSWORD });
    expect(response.body.resultCode).toBe(0);
  });
});
