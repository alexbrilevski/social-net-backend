import request from "supertest";
import { describe, expect, test } from "vitest";
import { createApp } from "../src/app.ts";
import { connectToDatabase, disconnectFromDatabase } from "../src/config/db.ts";

const app = createApp();

describe("App", () => {
  test("health check succeeds when the database is connected", async () => {
    const response = await request(app).get("/api/1.0/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: { status: "ok" },
      resultCode: 0,
      messages: [],
    });
  });

  test("health check fails when the database is disconnected", async () => {
    await disconnectFromDatabase();
    try {
      const response = await request(app).get("/api/1.0/health");
      expect(response.status).toBe(503);
      expect(response.body.resultCode).toBe(1);
    } finally {
      await connectToDatabase();
    }
  });

  test("unknown route returns 404 in the API response format", async () => {
    const response = await request(app).get("/api/1.0/unknown");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      data: {},
      resultCode: 1,
      messages: ["Resource not found"],
    });
  });

  test("malformed JSON returns 400", async () => {
    const response = await request(app)
      .post("/api/1.0/health")
      .set("Content-Type", "application/json")
      .send("{ broken");

    expect(response.status).toBe(400);
    expect(response.body.resultCode).toBe(1);
  });

  test("CORS preflight allows the client with cookies and the API-KEY header", async () => {
    const response = await request(app)
      .options("/api/1.0/health")
      .set("Origin", "http://localhost:3000")
      .set("Access-Control-Request-Method", "PUT")
      .set("Access-Control-Request-Headers", "api-key,content-type");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(
      "http://localhost:3000",
    );
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
    expect(response.headers["access-control-allow-headers"]).toContain("api-key");
  });
});
