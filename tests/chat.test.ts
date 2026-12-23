import { once } from "node:events";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { WebSocket } from "ws";
import { createApp } from "../src/app.ts";
import { attachChat, CHAT_PATH } from "../src/chat/chatServer.ts";
import { ChatMessage } from "../src/models/ChatMessage.ts";
import { User } from "../src/models/User.ts";
import { hashPassword } from "../src/utils/password.ts";

const app = createApp();
const server = app.listen(0);
const chat = attachChat(server);

const ORIGIN = "http://localhost:3000";
const PASSWORD = "password1";

type ChatItem = { message: string; photo: string | null; userId: string; userName: string };

let chatUrl: string;
let passwordHash: string;
let alexCookie: string;
let kateCookie: string;
let alexId: string;
const openClients: WebSocket[] = [];

beforeAll(async () => {
  if (!server.listening) await once(server, "listening");
  chatUrl = `ws://127.0.0.1:${(server.address() as AddressInfo).port}${CHAT_PATH}`;
  passwordHash = await hashPassword(PASSWORD);
});

afterAll(async () => {
  chat.close();
  server.close();
});

const signIn = async (login: string) => {
  const response = await request(app)
    .post("/api/1.0/auth/login")
    .send({ email: `${login}@example.com`, password: PASSWORD });
  return response.headers["set-cookie"]?.[0]?.split(";")[0] ?? "";
};

beforeEach(async () => {
  for (const client of openClients.splice(0)) client.terminate();

  const [alex] = await User.insertMany(
    [
      ["alex", "Alex B"],
      ["kate", "Kate C"],
    ].map(([login, fullName]) => ({
      login,
      fullName,
      email: `${login}@example.com`,
      passwordHash,
    })),
  );
  alexId = alex!.id;
  [alexCookie, kateCookie] = await Promise.all([signIn("alex"), signIn("kate")]);
});

// Connects and collects every batch of messages the server sends.
const connect = async (cookie: string, origin = ORIGIN) => {
  const client = new WebSocket(chatUrl, { headers: { cookie, origin } });
  openClients.push(client);
  const batches: ChatItem[][] = [];
  client.on("message", (data) => batches.push(JSON.parse(data.toString())));
  await once(client, "open");
  // The first batch is the history.
  await expect.poll(() => batches.length).toBe(1);
  return { client, batches };
};

// Resolves with the HTTP status if the server refuses the connection.
const getRefusal = (headers: Record<string, string>, url = chatUrl) =>
  new Promise<number>((resolve, reject) => {
    const client = new WebSocket(url, { headers });
    client.on("unexpected-response", (_req, res) => resolve(res.statusCode ?? 0));
    client.on("open", () => reject(new Error("The connection was accepted")));
    client.on("error", () => {});
  });

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("Connecting", () => {
  test("refuses guests, other sites and other paths", async () => {
    expect(await getRefusal({ origin: ORIGIN })).toBe(401);
    expect(await getRefusal({ origin: ORIGIN, cookie: "sid=forged" })).toBe(401);
    expect(await getRefusal({ origin: "https://evil.example", cookie: alexCookie })).toBe(403);
    expect(await getRefusal({ cookie: alexCookie })).toBe(403);
    expect(
      await getRefusal({ origin: ORIGIN, cookie: alexCookie }, chatUrl.replace(CHAT_PATH, "/other")),
    ).toBe(404);
  });

  test("sends the latest 100 messages, oldest first", async () => {
    const user = await User.findById(alexId);
    await ChatMessage.insertMany(
      Array.from({ length: 105 }, (_, i) => ({ user: user!._id, body: `m${i}` })),
    );

    const { batches } = await connect(alexCookie);
    const history = batches[0]!;
    expect(history).toHaveLength(100);
    expect(history[0]).toEqual({
      message: "m5",
      photo: null,
      userId: alexId,
      userName: "Alex B",
    });
    expect(history.at(-1)?.message).toBe("m104");
  });
});

describe("Messages", () => {
  test("are sent to every connected user and saved", async () => {
    const alex = await connect(alexCookie);
    const kate = await connect(kateCookie);

    alex.client.send("  Hello everyone  ");
    const expected = [{ message: "Hello everyone", photo: null, userId: alexId, userName: "Alex B" }];
    await expect.poll(() => kate.batches[1]).toEqual(expected);
    await expect.poll(() => alex.batches[1]).toEqual(expected);

    const later = await connect(kateCookie);
    expect(later.batches[0]).toEqual(expected);
  });

  test("empty, too long and binary messages are ignored", async () => {
    const alex = await connect(alexCookie);
    alex.client.send("   ");
    alex.client.send("a".repeat(1001));
    alex.client.send(Buffer.from("binary"), { binary: true });
    alex.client.send("valid");

    await expect.poll(() => alex.batches.length).toBe(2);
    await pause(200);
    expect(alex.batches.slice(1).flat().map((item) => item.message)).toEqual(["valid"]);
    expect(await ChatMessage.countDocuments()).toBe(1);
  });

  test("a user can send at most 5 messages per second", async () => {
    const alex = await connect(alexCookie);
    for (let i = 0; i < 8; i++) alex.client.send(`m${i}`);

    await expect.poll(() => alex.batches.length).toBe(6);
    await pause(300);
    expect(alex.batches).toHaveLength(6);
  });
});

describe("Signing out", () => {
  test("closes only that session's connections", async () => {
    const alex = await connect(alexCookie);
    const kate = await connect(kateCookie);
    const closed = once(alex.client, "close");

    await request(app).delete("/api/1.0/auth/login").set("Cookie", alexCookie);

    const [code] = await closed;
    expect(code).toBe(1000);
    expect(kate.client.readyState).toBe(WebSocket.OPEN);
    expect(await getRefusal({ origin: ORIGIN, cookie: alexCookie })).toBe(401);
  });
});
