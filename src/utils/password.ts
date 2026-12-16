import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const SCRYPT_OPTIONS = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };

const deriveKey = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });

export const hashPassword = async (password: string): Promise<string> => {
  const salt = randomBytes(SALT_LENGTH);
  const key = await deriveKey(password, salt);
  return `${salt.toString("base64")}:${key.toString("base64")}`;
};

// Without a stored hash it still does the same work and returns false, so the
// response time doesn't reveal whether the user exists.
export const verifyPassword = async (
  password: string,
  storedHash: string | undefined,
): Promise<boolean> => {
  const [salt = "", key = ""] = storedHash?.split(":") ?? [];
  const expectedKey = Buffer.from(key, "base64");
  const actualKey = await deriveKey(password, Buffer.from(salt, "base64"));

  return (
    expectedKey.length === actualKey.length &&
    timingSafeEqual(expectedKey, actualKey)
  );
};
