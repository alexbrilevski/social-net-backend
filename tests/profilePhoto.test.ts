import { readdir, rm } from "node:fs/promises";
import request from "supertest";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createApp } from "../src/app.ts";
import { UPLOADS_DIR } from "../src/config/uploads.ts";

const app = createApp();

const PHOTO = "/api/1.0/profile/photo";
const INVALID_IMAGE = "Image must be a valid JPEG, PNG, WebP or GIF file";

const createImage = (width = 600, height = 300) =>
  sharp({ create: { width, height, channels: 3, background: "red" } });

const getFiles = () => readdir(UPLOADS_DIR).catch(() => []);

let agent: ReturnType<typeof request.agent>;
let userId: string;

beforeEach(async () => {
  agent = request.agent(app);
  const user = { email: "alex@example.com", login: "alex", password: "password1" };
  const response = await agent.post("/api/1.0/auth/register").send(user);
  userId = response.body.data.userId;
  await agent.post("/api/1.0/auth/login").send(user);
});

afterEach(async () => {
  await rm(UPLOADS_DIR, { recursive: true, force: true });
});

const upload = (file: Buffer, name = "photo.png") =>
  agent.put(PHOTO).attach("image", file, name);

const download = (url: string) =>
  request(app).get(new URL(url).pathname).responseType("blob");

describe("Uploading a photo", () => {
  test("saves square photos and returns links that work", async () => {
    const response = await upload(await createImage().png().toBuffer());

    expect(response.body.resultCode).toBe(0);
    const { photos } = response.body.data;
    expect(photos.small).toMatch(/^http:\/\/localhost:5000\/uploads\/.+\.webp$/);

    for (const [url, size] of [
      [photos.small, 100],
      [photos.large, 400],
    ] as const) {
      const file = await download(url);
      expect(file.status).toBe(200);
      expect(file.headers["content-type"]).toBe("image/webp");
      const { width, height } = await sharp(file.body).metadata();
      expect([width, height]).toEqual([size, size]);
    }

    const profile = await request(app).get(`/api/1.0/profile/${userId}`);
    expect(profile.body.photos).toEqual(photos);
  });

  test("deletes the previous photo", async () => {
    const image = await createImage().jpeg().toBuffer();
    const first = await upload(image);
    const second = await upload(image);

    expect(await getFiles()).toHaveLength(2);
    expect((await download(first.body.data.photos.large)).status).toBe(404);
    expect((await download(second.body.data.photos.large)).status).toBe(200);
  });

  test("applies the camera rotation and removes metadata", async () => {
    // The left half is red and the right half is blue, rotated by 90 degrees.
    const blue = await sharp({
      create: { width: 100, height: 200, channels: 3, background: "blue" },
    })
      .png()
      .toBuffer();
    const image = await createImage(200, 200)
      .composite([{ input: blue, left: 100, top: 0 }])
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    const response = await upload(image, "photo.jpg");
    const file = await download(response.body.data.photos.large);

    const metadata = await sharp(file.body).metadata();
    expect(metadata.orientation).toBeUndefined();
    expect(metadata.exif).toBeUndefined();

    // After rotation red is at the top, so the top right corner is red.
    const corner = await sharp(file.body)
      .extract({ left: 380, top: 10, width: 1, height: 1 })
      .raw()
      .toBuffer();
    expect(corner[0]).toBeGreaterThan(200);
    expect(corner[2]).toBeLessThan(50);
  });
});

describe("Rejected uploads", () => {
  const svg = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
  );

  test.each([
    ["text with an image name", Buffer.from("not an image")],
    ["SVG", svg],
  ])("%s", async (_name, file) => {
    const response = await upload(file);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: {},
      resultCode: 1,
      messages: [INVALID_IMAGE],
    });
    expect(await getFiles()).toEqual([]);
  });

  test("a damaged image", async () => {
    const image = await createImage().png().toBuffer();
    const response = await upload(image.subarray(0, image.length / 2));

    expect(response.body.messages).toEqual([INVALID_IMAGE]);
  });

  test("a file over 10 MB", async () => {
    const response = await upload(Buffer.alloc(10 * 1024 * 1024 + 1));

    expect(response.status).toBe(200);
    expect(response.body.messages).toEqual(["Image must be at most 10 MB"]);
  });

  test("a missing file or a wrong field", async () => {
    const image = await createImage().png().toBuffer();
    const responses = [
      await agent.put(PHOTO),
      await agent.put(PHOTO).attach("file", image, "photo.png"),
    ];

    for (const response of responses) {
      expect(response.status).toBe(200);
      expect(response.body.messages).toEqual([
        "Send one image in the 'image' field",
      ]);
    }
  });

  test("a guest", async () => {
    const response = await request(app).put(PHOTO);

    expect(response.status).toBe(401);
    expect(await getFiles()).toEqual([]);
  });
});
