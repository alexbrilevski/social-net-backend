import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { env } from "../config/env.ts";
import { UPLOADS_DIR, UPLOADS_ROUTE } from "../config/uploads.ts";

// File names, not URLs, are stored in the database, so that the server
// address can change. Null means the user has no photo.
type Photos =
  | { small?: string | null; large?: string | null }
  | null
  | undefined;

const SMALL_SIZE = 100;
const LARGE_SIZE = 400;
const MAX_PIXELS = 100_000_000;
const ALLOWED_FORMATS = ["jpeg", "png", "webp", "gif"];

const resize = (image: Buffer, size: number) =>
  sharp(image, { limitInputPixels: MAX_PIXELS })
    // Applies the rotation saved by phone cameras. All other metadata,
    // including the location, is removed.
    .rotate()
    .resize(size, size, { fit: "cover" })
    .webp()
    .toBuffer();

// Returns null if the file isn't a supported image. The content is checked,
// because the file name and type sent by the client can't be trusted.
export const createAvatar = async (file: Buffer) => {
  try {
    const { format } = await sharp(file).metadata();
    if (!ALLOWED_FORMATS.includes(format)) return null;

    const [small, large] = await Promise.all([
      resize(file, SMALL_SIZE),
      resize(file, LARGE_SIZE),
    ]);
    return { small, large };
  } catch {
    return null;
  }
};

export const savePhotos = async (images: { small: Buffer; large: Buffer }) => {
  // A new name for each upload lets browsers cache photos permanently.
  const id = randomUUID();
  const photos = { small: `${id}-small.webp`, large: `${id}-large.webp` };

  await mkdir(UPLOADS_DIR, { recursive: true });
  await Promise.all([
    writeFile(path.join(UPLOADS_DIR, photos.small), images.small),
    writeFile(path.join(UPLOADS_DIR, photos.large), images.large),
  ]);
  return photos;
};

export const deletePhotos = async (photos: Photos) => {
  const names = [photos?.small, photos?.large].filter((name) => name != null);
  await Promise.all(
    names.map((name) => rm(path.join(UPLOADS_DIR, name), { force: true })),
  );
};

const getPhotoUrl = (name: string | null | undefined) =>
  name ? new URL(`${UPLOADS_ROUTE}/${name}`, env.PUBLIC_URL).href : null;

export const getPhotoUrls = (photos: Photos) => ({
  small: getPhotoUrl(photos?.small),
  large: getPhotoUrl(photos?.large),
});
