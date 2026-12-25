import request from "supertest";
import { beforeEach, describe, expect, test } from "vitest";
import { createApp } from "../src/app.ts";
import { Captcha } from "../src/models/Captcha.ts";
import { LoginAttempts } from "../src/models/LoginAttempts.ts";

const app = createApp();

const LOGIN = "/api/1.0/auth/login";
const CAPTCHA = "/api/1.0/security/get-captcha-url";

const credentials = { email: "alex@example.com", password: "correct-password" };
const wrongCredentials = { ...credentials, password: "wrong-password" };

type Agent = ReturnType<typeof request.agent>;

const requestCaptcha = async (agent: Agent) => {
  await agent.get(CAPTCHA);
  const captcha = await Captcha.findOne().sort({ _id: -1 });
  return captcha?.text ?? "";
};

const setAttempts = (key: string, count: number) =>
  LoginAttempts.create({
    _id: key,
    count,
    expiresAt: new Date(Date.now() + 60_000),
  });

let userId: string;

beforeEach(async () => {
  const response = await request(app)
    .post("/api/1.0/auth/register")
    .send({ ...credentials, login: "alex" });
  userId = response.body.data.userId;
});

describe("Captcha image", () => {
  test("is returned as an SVG data URL without the answer", async () => {
    const response = await request(app).get(CAPTCHA);
    const captcha = await Captcha.findOne();

    expect(response.status).toBe(200);
    expect(Object.keys(response.body)).toEqual(["url"]);

    const [prefix, data = ""] = response.body.url.split(",");
    const svg = Buffer.from(data, "base64").toString();
    expect(prefix).toBe("data:image/svg+xml;base64");
    expect(svg).toMatch(/^<svg/);
    expect(svg).not.toContain(captcha?.text);
  });
});

describe("Login with captcha", () => {
  test("is required from the fifth failed attempt", async () => {
    const codes = [];
    for (let i = 0; i < 5; i++) {
      const response = await request(app).post(LOGIN).send(wrongCredentials);
      codes.push(response.body.resultCode);
    }
    expect(codes).toEqual([1, 1, 1, 1, 10]);

    // Even the correct password isn't enough now.
    const response = await request(app).post(LOGIN).send(credentials);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: {},
      resultCode: 10,
      messages: ["Enter the symbols from the image"],
    });
  });

  test("works the same for an unknown email", async () => {
    await setAttempts("nobody@example.com", 4);
    const response = await request(app)
      .post(LOGIN)
      .send({ ...credentials, email: "Nobody@example.com" });

    expect(response.body.resultCode).toBe(10);
  });

  test("a correct captcha and password sign in and reset the limit", async () => {
    await setAttempts(userId, 5);
    const agent = request.agent(app);
    const captcha = await requestCaptcha(agent);

    const response = await agent
      .post(LOGIN)
      .send({ ...credentials, captcha: captcha.toLowerCase() });
    expect(response.body.resultCode).toBe(0);

    const next = await request(app).post(LOGIN).send(wrongCredentials);
    expect(next.body.resultCode).toBe(1);
  });

  test("an incorrect captcha is rejected", async () => {
    await setAttempts(userId, 5);
    const agent = request.agent(app);
    await requestCaptcha(agent);

    const response = await agent
      .post(LOGIN)
      .send({ ...credentials, captcha: "wrong" });
    expect(response.body.resultCode).toBe(10);
    expect(response.body.messages).toEqual(["Incorrect symbols from the image"]);
  });

  test("a captcha can't be used twice", async () => {
    await setAttempts(userId, 5);
    const agent = request.agent(app);
    const captcha = await requestCaptcha(agent);

    const first = await agent.post(LOGIN).send({ ...wrongCredentials, captcha });
    expect(first.body.messages).toEqual(["Incorrect email or password"]);
    expect(first.body.resultCode).toBe(10);

    const second = await agent.post(LOGIN).send({ ...credentials, captcha });
    expect(second.body.messages).toEqual(["Incorrect symbols from the image"]);
  });

  test("an expired captcha is rejected", async () => {
    await setAttempts(userId, 5);
    const agent = request.agent(app);
    const captcha = await requestCaptcha(agent);
    await Captcha.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });

    const response = await agent.post(LOGIN).send({ ...credentials, captcha });
    expect(response.body.resultCode).toBe(10);
  });

  test("a captcha from another session is rejected", async () => {
    await setAttempts(userId, 5);
    const captcha = await requestCaptcha(request.agent(app));

    const response = await request(app)
      .post(LOGIN)
      .send({ ...credentials, captcha });
    expect(response.body.resultCode).toBe(10);
  });

  test("simultaneous requests can't exceed the limit", async () => {
    const responses = await Promise.all(
      Array.from({ length: 12 }, () =>
        request(app).post(LOGIN).send(wrongCredentials),
      ),
    );
    const passwordChecks = responses.filter(
      ({ body }) => body.messages[0] === "Incorrect email or password",
    );
    expect(responses.every(({ status }) => status === 200)).toBe(true);
    expect(passwordChecks).toHaveLength(5);
  });

  test("invisible characters in the email don't bypass the limit", async () => {
    await setAttempts(userId, 5);
    const response = await request(app)
      .post(LOGIN)
      .send({ ...credentials, email: "alex​@example.com" });

    expect(response.body.resultCode).toBe(10);
  });
});
