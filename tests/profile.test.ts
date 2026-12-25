import request from "supertest";
import { beforeEach, describe, expect, test } from "vitest";
import { createApp } from "../src/app.ts";
import { User } from "../src/models/User.ts";

const app = createApp();

const PROFILE = "/api/1.0/profile";
const STATUS = "/api/1.0/profile/status";
const UNKNOWN_ID = "0123456789abcdef01234567";

const emptyContacts = {
  github: "",
  vk: "",
  facebook: "",
  instagram: "",
  twitter: "",
  website: "",
  youtube: "",
  mainLink: "",
};

let agent: ReturnType<typeof request.agent>;
let userId: string;

beforeEach(async () => {
  agent = request.agent(app);
  const user = { email: "alex@example.com", login: "alex", password: "password1" };
  const response = await agent.post("/api/1.0/auth/register").send(user);
  userId = response.body.data.userId;
  await agent.post("/api/1.0/auth/login").send(user);
});

const getProfile = async () =>
  (await request(app).get(`${PROFILE}/${userId}`)).body;

describe("Reading a profile", () => {
  test("returns every field of a new user and nothing private", async () => {
    expect(await getProfile()).toEqual({
      userId,
      fullName: "alex",
      aboutMe: "",
      lookingForAJob: false,
      lookingForAJobDescription: "",
      contacts: emptyContacts,
      photos: { small: null, large: null },
    });
  });

  test("works for users created before profiles existed", async () => {
    await User.collection.updateOne(
      { login: "alex" },
      { $unset: { fullName: "", contacts: "", photos: "", status: "" } },
    );

    const profile = await getProfile();
    expect(profile.fullName).toBe("alex");
    expect(profile.contacts).toEqual(emptyContacts);
    expect(profile.photos).toEqual({ small: null, large: null });
    expect((await request(app).get(`${STATUS}/${userId}`)).body).toBe("");
  });

  test.each([
    ["unknown", UNKNOWN_ID],
    ["malformed", "undefined"],
  ])("returns 404 for an %s id", async (_name, id) => {
    for (const path of [PROFILE, STATUS]) {
      const response = await request(app).get(`${path}/${id}`);
      expect(response.status).toBe(404);
      expect(response.body.messages).toEqual(["User not found"]);
    }
  });
});

describe("Updating a profile", () => {
  test("saves the profile and ignores fields that can't be edited", async () => {
    const changes = {
      fullName: "Alex B",
      aboutMe: "Hello",
      lookingForAJob: true,
      lookingForAJobDescription: "Node.js",
      contacts: { ...emptyContacts, github: "https://github.com/alex" },
    };
    const response = await agent.put(PROFILE).send({
      ...changes,
      userId: UNKNOWN_ID,
      photos: { small: "x", large: "x" },
      email: "new@example.com",
      passwordHash: "x",
    });

    expect(response.body).toEqual({ data: {}, resultCode: 0, messages: [] });
    expect(await getProfile()).toEqual({
      userId,
      ...changes,
      photos: { small: null, large: null },
    });
    expect((await User.findById(userId))?.email).toBe("alex@example.com");
  });

  test("clears fields that are missing or null", async () => {
    await agent.put(PROFILE).send({
      fullName: "Alex B",
      aboutMe: "Hello",
      lookingForAJob: true,
      contacts: { github: "https://github.com/alex", vk: "https://vk.com/alex" },
    });
    await agent.put(PROFILE).send({ fullName: "Alex B", contacts: { vk: null } });

    const profile = await getProfile();
    expect(profile.aboutMe).toBe("");
    expect(profile.lookingForAJob).toBe(false);
    expect(profile.contacts).toEqual(emptyContacts);
  });

  test("doesn't change the status", async () => {
    await agent.put(STATUS).send({ status: "Busy" });
    await agent.put(PROFILE).send({ fullName: "Alex B" });

    expect((await request(app).get(`${STATUS}/${userId}`)).body).toBe("Busy");
  });

  test.each(["javascript:alert(1)", "github.com/alex"])(
    "rejects the contact link %s",
    async (github) => {
      const response = await agent
        .put(PROFILE)
        .send({ fullName: "Alex B", contacts: { github } });

      expect(response.status).toBe(200);
      expect(response.body.resultCode).toBe(1);
      expect(response.body.messages).toEqual([
        "github must be a full link starting with http:// or https://",
      ]);
      expect((await getProfile()).fullName).toBe("alex");
    },
  );

  test("rejects an empty full name", async () => {
    const response = await agent.put(PROFILE).send({ fullName: " " });

    expect(response.body.messages).toEqual(["Full name is required"]);
  });
});

describe("Status", () => {
  test("can be set and cleared", async () => {
    for (const status of ["Learning Node.js", ""]) {
      const response = await agent.put(STATUS).send({ status });
      expect(response.body.resultCode).toBe(0);

      const saved = await request(app).get(`${STATUS}/${userId}`);
      expect(saved.status).toBe(200);
      expect(saved.body).toBe(status);
    }
  });

  test("can't be longer than 300 characters", async () => {
    const response = await agent.put(STATUS).send({ status: "a".repeat(301) });

    expect(response.status).toBe(200);
    expect(response.body.messages).toEqual([
      "Status must be at most 300 characters",
    ]);
  });
});

describe("Access", () => {
  test("guests can't update a profile or status", async () => {
    for (const path of [PROFILE, STATUS]) {
      const response = await request(app)
        .put(path)
        .send({ fullName: "Hacker", status: "Hacked" });
      expect(response.status).toBe(401);
      expect(response.body.messages).toEqual(["You are not authorized"]);
    }
  });

  test("a deleted user can't update a profile", async () => {
    await User.deleteOne({ _id: userId });
    const response = await agent.put(PROFILE).send({ fullName: "Ghost" });

    expect(response.status).toBe(401);
  });
});
