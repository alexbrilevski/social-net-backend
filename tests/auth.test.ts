import request from "supertest";
import { describe, expect, test } from "vitest";
import { createApp } from "../src/app.ts";
import { User } from "../src/models/User.ts";

const app = createApp();

const REGISTER = "/api/1.0/auth/register";
const LOGIN = "/api/1.0/auth/login";
const ME = "/api/1.0/auth/me";

const user = {
  email: "alex@example.com",
  login: "Alex",
  password: "correct-password",
};
const credentials = { email: user.email, password: user.password };

const register = (data: object = user) => request(app).post(REGISTER).send(data);

const getCookie = (response: request.Response) =>
  response.headers["set-cookie"]?.[0] ?? "";

describe("Registration", () => {
  test("creates a user and returns the id as a string", async () => {
    const response = await register();

    expect(response.body).toEqual({
      data: { userId: expect.stringMatching(/^[0-9a-f]{24}$/) },
      resultCode: 0,
      messages: [],
    });
    expect(await User.exists({ _id: response.body.data.userId })).toBeTruthy();
  });

  test("doesn't store the plain password", async () => {
    await register();
    const saved = await User.findOne({ email: user.email }).select("+passwordHash");

    expect(saved?.passwordHash).toBeTruthy();
    expect(saved?.passwordHash).not.toContain(user.password);
  });

  test("rejects a taken email and login, ignoring letter case", async () => {
    await register();
    const response = await register({
      ...user,
      email: "ALEX@example.com",
      login: "alex",
    });

    expect(response.body.resultCode).toBe(1);
    expect(response.body.messages).toEqual([
      "Email is already in use",
      "Login is already in use",
    ]);
  });

  test("creates only one user from simultaneous identical requests", async () => {
    const responses = await Promise.all([register(), register(), register()]);
    const codes = responses.map((response) => response.body.resultCode).sort();

    expect(codes).toEqual([0, 1, 1]);
    expect(await User.countDocuments()).toBe(1);
  });

  test.each([
    ["invalid email", { ...user, email: "nope" }, "Email is invalid"],
    [
      "short password",
      { ...user, password: "short" },
      "Password must be at least 8 characters",
    ],
    [
      "invalid login",
      { ...user, login: "a b" },
      "Login must be 3-30 characters: letters, digits, '_' or '-'",
    ],
  ])("rejects %s", async (_name, data, message) => {
    const response = await register(data);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: {},
      resultCode: 1,
      messages: [message],
    });
  });

  test("rejects a missing body", async () => {
    const response = await request(app).post(REGISTER);

    expect(response.status).toBe(200);
    expect(response.body.messages).toEqual(["Request body is required"]);
  });
});

describe("Login", () => {
  test("signs the user in, and logout signs them out", async () => {
    const { userId } = (await register()).body.data;
    const agent = request.agent(app);

    const loginResponse = await agent.post(LOGIN).send(credentials);
    expect(loginResponse.body).toEqual({
      data: { userId },
      resultCode: 0,
      messages: [],
    });

    const meResponse = await agent.get(ME);
    expect(meResponse.body.data).toEqual({
      id: userId,
      email: user.email,
      login: user.login,
    });

    const logoutResponse = await agent.delete(LOGIN);
    expect(logoutResponse.body.resultCode).toBe(0);
    expect((await agent.get(ME)).body.resultCode).toBe(1);

    // The old cookie must stop working too, not just be cleared.
    const replay = await request(app)
      .get(ME)
      .set("Cookie", getCookie(loginResponse));
    expect(replay.body.resultCode).toBe(1);
  });

  test("sets a cookie that lasts until the browser closes by default", async () => {
    await register();
    const response = await request(app).post(LOGIN).send(credentials);

    expect(getCookie(response)).toContain("HttpOnly");
    expect(getCookie(response)).toContain("SameSite=Lax");
    expect(getCookie(response)).not.toContain("Expires");
  });

  test("sets a 30-day cookie with rememberMe", async () => {
    await register();
    const response = await request(app)
      .post(LOGIN)
      .send({ ...credentials, rememberMe: true });

    const expires = /Expires=([^;]+)/.exec(getCookie(response))?.[1] ?? "";
    const days = (Date.parse(expires) - Date.now()) / (24 * 60 * 60 * 1000);
    expect(days).toBeCloseTo(30, 1);
  });

  test("accepts the body sent by the front end", async () => {
    await register();
    const response = await request(app)
      .post(LOGIN)
      .send({ ...credentials, rememberMe: false, captcha: null });

    expect(response.body.resultCode).toBe(0);
  });

  test("gives the same answer for a wrong password and an unknown email", async () => {
    await register();
    const wrongPassword = await request(app)
      .post(LOGIN)
      .send({ ...credentials, password: "wrong-password" });
    const unknownEmail = await request(app)
      .post(LOGIN)
      .send({ ...credentials, email: "nobody@example.com" });

    expect(wrongPassword.status).toBe(200);
    expect(wrongPassword.body).toEqual({
      data: {},
      resultCode: 1,
      messages: ["Incorrect email or password"],
    });
    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(getCookie(wrongPassword)).toBe("");
  });

  test("rejects query objects instead of strings", async () => {
    await register();
    const response = await request(app)
      .post(LOGIN)
      .send({ email: { $ne: null }, password: user.password });

    expect(response.body.messages).toEqual(["Email is required"]);
  });
});

test("POST /auth/logout signs the user out too", async () => {
  await register();
  const agent = request.agent(app);
  await agent.post(LOGIN).send(credentials);

  const response = await agent.post("/api/1.0/auth/logout");
  expect(response.body).toEqual({ data: {}, resultCode: 0, messages: [] });
  expect((await agent.get(ME)).body.resultCode).toBe(1);
});

describe("Current user", () => {
  test("returns resultCode 1 with HTTP 200 for a guest", async () => {
    const response = await request(app).get(ME);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: {},
      resultCode: 1,
      messages: ["You are not authorized"],
    });
  });

  test("logout succeeds for a guest", async () => {
    const response = await request(app).delete(LOGIN);

    expect(response.body.resultCode).toBe(0);
  });
});
