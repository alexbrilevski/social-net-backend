import { LoginAttempts } from "../models/LoginAttempts.ts";

export const MAX_ATTEMPTS_WITHOUT_CAPTCHA = 5;

const ATTEMPTS_TTL_MS = 15 * 60 * 1000;

// Returns the number of attempts, including this one, since the last
// successful login or 15-minute pause.
export const countLoginAttempt = async (key: string): Promise<number> => {
  const attempts = await LoginAttempts.findOneAndUpdate(
    { _id: key },
    {
      $inc: { count: 1 },
      $set: { expiresAt: new Date(Date.now() + ATTEMPTS_TTL_MS) },
    },
    { upsert: true, returnDocument: "after" },
  );
  return attempts.count;
};

export const resetLoginAttempts = async (key: string) => {
  await LoginAttempts.deleteOne({ _id: key });
};
