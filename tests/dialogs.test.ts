import request from "supertest";
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { createApp } from "../src/app.ts";
import { Message } from "../src/models/Message.ts";
import { User } from "../src/models/User.ts";
import { hashPassword } from "../src/utils/password.ts";

const app = createApp();

const DIALOGS = "/api/1.0/dialogs";
const UNKNOWN_ID = "0123456789abcdef01234567";
const PASSWORD = "password1";

type Agent = ReturnType<typeof request.agent>;
type Item = { id: string; body: string; viewed: boolean };

let passwordHash: string;
let alex: Agent;
let kate: Agent;
let alexId: string;
let kateId: string;
let bobId: string;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(async () => {
  const [a, k, b] = await User.insertMany(
    [
      ["alex", "Alex B"],
      ["kate", "Kate C"],
      ["bob", "Bob D"],
    ].map(([login, fullName]) => ({
      login,
      fullName,
      email: `${login}@example.com`,
      passwordHash,
    })),
  );
  [alexId, kateId, bobId] = [a!.id, k!.id, b!.id];

  [alex, kate] = [request.agent(app), request.agent(app)];
  await Promise.all([
    alex.post("/api/1.0/auth/login").send({ email: "alex@example.com", password: PASSWORD }),
    kate.post("/api/1.0/auth/login").send({ email: "kate@example.com", password: PASSWORD }),
  ]);
});

const send = (agent: Agent, to: string, body: string) =>
  agent.post(`${DIALOGS}/${to}/messages`).send({ body });

const bodies = (response: request.Response): string[] =>
  response.body.items.map((item: Item) => item.body);

describe("Sending messages", () => {
  test("returns the message in the original format", async () => {
    const response = await send(alex, kateId, "  Hi!  ");

    expect(response.body).toEqual({
      data: {
        message: {
          id: expect.any(String),
          body: "Hi!",
          addedAt: expect.any(String),
          senderId: alexId,
          senderName: "Alex B",
          recipientId: kateId,
          viewed: false,
        },
      },
      resultCode: 0,
      messages: [],
    });
  });

  test.each([
    ["an empty message", "  ", "Message is required"],
    ["a message over 1000 characters", "a".repeat(1001), "Message must be at most 1000 characters"],
  ])("rejects %s", async (_name, body, error) => {
    const response = await send(alex, kateId, body);

    expect(response.status).toBe(200);
    expect(response.body.messages).toEqual([error]);
    expect(await Message.countDocuments()).toBe(0);
  });

  test("rejects messages to yourself and unknown users", async () => {
    expect((await send(alex, alexId, "Hi")).body.messages).toEqual([
      "You can't message yourself",
    ]);
    expect((await send(alex, UNKNOWN_ID, "Hi")).status).toBe(404);
    expect((await send(alex, "undefined", "Hi")).status).toBe(404);
  });
});

describe("Reading messages", () => {
  test("shows both sides of the conversation, newest page first", async () => {
    for (let i = 1; i <= 5; i++) {
      await send(i % 2 ? alex : kate, i % 2 ? kateId : alexId, `m${i}`);
    }

    const page1 = await alex.get(`${DIALOGS}/${kateId}/messages?count=2`);
    const page3 = await alex.get(`${DIALOGS}/${kateId}/messages?count=2&page=3`);
    expect(bodies(page1)).toEqual(["m4", "m5"]);
    expect(bodies(page3)).toEqual(["m1"]);
    expect(page1.body.totalCount).toBe(5);
    expect(page1.body.error).toBeNull();

    const kateView = await kate.get(`${DIALOGS}/${alexId}/messages`);
    expect(bodies(kateView)).toEqual(["m1", "m2", "m3", "m4", "m5"]);
  });

  test("doesn't mix conversations", async () => {
    await send(alex, kateId, "to Kate");
    await send(alex, bobId, "to Bob");

    expect(bodies(await kate.get(`${DIALOGS}/${alexId}/messages`))).toEqual(["to Kate"]);
    expect(bodies(await alex.get(`${DIALOGS}/${bobId}/messages`))).toEqual(["to Bob"]);
  });

  test("rejects an invalid page size", async () => {
    const response = await alex.get(`${DIALOGS}/${kateId}/messages?count=101`);

    expect(response.body).toEqual({
      items: [],
      totalCount: 0,
      error: "Count must be a whole number from 1 to 100",
    });
  });

  test("returns only messages newer than a date", async () => {
    await send(alex, kateId, "old");
    const { addedAt } = (await send(alex, kateId, "middle")).body.data.message;
    await send(kate, alexId, "new");

    const response = await alex
      .get(`${DIALOGS}/${kateId}/messages/new`)
      .query({ newerThen: addedAt });
    expect(response.body.map((item: Item) => item.body)).toEqual(["new"]);

    const invalid = await alex.get(`${DIALOGS}/${kateId}/messages/new?newerThen=soon`);
    expect(invalid.body.resultCode).toBe(1);
  });
});

describe("Viewed status and new messages", () => {
  test("marks messages as viewed when the recipient opens the conversation", async () => {
    const { id } = (await send(alex, kateId, "Hi")).body.data.message;
    await send(alex, kateId, "Are you there?");
    const viewed = async () => (await alex.get(`${DIALOGS}/messages/${id}/viewed`)).body;

    expect(await viewed()).toBe(false);
    expect((await kate.get(`${DIALOGS}/messages/new/count`)).body).toBe(2);

    // The sender reading their own conversation doesn't count.
    await alex.get(`${DIALOGS}/${kateId}/messages`);
    expect(await viewed()).toBe(false);

    await kate.get(`${DIALOGS}/${alexId}/messages`);
    expect(await viewed()).toBe(true);
    expect((await kate.get(`${DIALOGS}/messages/new/count`)).body).toBe(0);
  });

  test("other users can't see a message", async () => {
    const { id } = (await send(alex, bobId, "Secret")).body.data.message;

    for (const response of [
      await kate.get(`${DIALOGS}/messages/${id}/viewed`),
      await kate.delete(`${DIALOGS}/messages/${id}`),
      await kate.post(`${DIALOGS}/messages/${id}/spam`),
      await kate.put(`${DIALOGS}/messages/${id}/restore`),
    ]) {
      expect(response.status).toBe(404);
      expect(response.body.messages).toEqual(["Message not found"]);
    }
  });
});

describe("Dialogs list", () => {
  test("lists conversations by latest activity with new message counts", async () => {
    await send(kate, alexId, "Hi from Kate");
    await send(kate, alexId, "Hello?");
    const before = Date.now();
    await alex.put(`${DIALOGS}/${bobId}`);

    const response = await alex.get(DIALOGS);
    expect(response.body).toEqual([
      {
        id: bobId,
        userName: "Bob D",
        hasNewMessages: false,
        newMessagesCount: 0,
        lastDialogActivityDate: expect.any(String),
        lastUserActivityDate: null,
        photos: { small: null, large: null },
      },
      expect.objectContaining({
        id: kateId,
        userName: "Kate C",
        hasNewMessages: true,
        newMessagesCount: 2,
        lastUserActivityDate: expect.any(String),
      }),
    ]);
    expect(Date.parse(response.body[0].lastDialogActivityDate)).toBeGreaterThanOrEqual(before);

    // Starting a conversation only changes your own list.
    expect((await kate.get(DIALOGS)).body.map((d: Item) => d.id)).toEqual([alexId]);
  });

  test("a new message moves the conversation to the top for both users", async () => {
    await send(alex, kateId, "1");
    await send(alex, bobId, "2");
    expect((await alex.get(DIALOGS)).body.map((d: Item) => d.id)).toEqual([bobId, kateId]);

    await send(kate, alexId, "3");
    expect((await alex.get(DIALOGS)).body.map((d: Item) => d.id)).toEqual([kateId, bobId]);
  });

  test("leaves out deleted users", async () => {
    await send(alex, kateId, "Hi");
    await User.deleteOne({ _id: kateId });

    expect((await alex.get(DIALOGS)).body).toEqual([]);
  });

  test("can't start a conversation with yourself", async () => {
    const response = await alex.put(`${DIALOGS}/${alexId}`);

    expect(response.body.messages).toEqual(["You can't message yourself"]);
  });
});

describe("Deleting, spam and restoring", () => {
  test("deleting hides the message only for you until restored", async () => {
    const { id } = (await send(alex, kateId, "Oops")).body.data.message;

    expect((await alex.delete(`${DIALOGS}/messages/${id}`)).body.resultCode).toBe(0);
    expect(bodies(await alex.get(`${DIALOGS}/${kateId}/messages`))).toEqual([]);
    expect(bodies(await kate.get(`${DIALOGS}/${alexId}/messages`))).toEqual(["Oops"]);

    await alex.put(`${DIALOGS}/messages/${id}/restore`);
    expect(bodies(await alex.get(`${DIALOGS}/${kateId}/messages`))).toEqual(["Oops"]);
  });

  test("spam hides a received message and doesn't count as new", async () => {
    const { id } = (await send(alex, kateId, "Buy now!")).body.data.message;

    expect((await kate.post(`${DIALOGS}/messages/${id}/spam`)).body.resultCode).toBe(0);
    expect(bodies(await kate.get(`${DIALOGS}/${alexId}/messages`))).toEqual([]);
    expect((await kate.get(`${DIALOGS}/messages/new/count`)).body).toBe(0);
    expect((await Message.findById(id))?.markedAsSpam).toBe(true);

    await kate.put(`${DIALOGS}/messages/${id}/restore`);
    expect((await Message.findById(id))?.markedAsSpam).toBe(false);
    expect(bodies(await kate.get(`${DIALOGS}/${alexId}/messages`))).toEqual(["Buy now!"]);
  });

  test("you can't mark your own message as spam", async () => {
    const { id } = (await send(alex, kateId, "Hi")).body.data.message;
    const response = await alex.post(`${DIALOGS}/messages/${id}/spam`);

    expect(response.body.messages).toEqual([
      "You can only mark messages sent to you as spam",
    ]);
  });
});

describe("Access", () => {
  test("guests can't use dialogs", async () => {
    const guest = request(app);
    for (const response of [
      await guest.get(DIALOGS),
      await guest.get(`${DIALOGS}/messages/new/count`),
      await guest.post(`${DIALOGS}/${kateId}/messages`).send({ body: "Hi" }),
    ]) {
      expect(response.status).toBe(401);
    }
    expect(await Message.countDocuments()).toBe(0);
  });
});
