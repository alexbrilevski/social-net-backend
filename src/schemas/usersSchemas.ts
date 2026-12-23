import { z } from "zod";

const PAGE_ERROR = "Page must be a whole number from 1 to 1000000";
const COUNT_ERROR = "Count must be a whole number from 1 to 100";
const FRIEND_ERROR = "Friend must be true or false";

export const usersQuerySchema = z.object({
  page: z.coerce
    .number(PAGE_ERROR)
    .int(PAGE_ERROR)
    .min(1, PAGE_ERROR)
    .max(1_000_000, PAGE_ERROR)
    .default(1),
  count: z.coerce
    .number(COUNT_ERROR)
    .int(COUNT_ERROR)
    .min(1, COUNT_ERROR)
    .max(100, COUNT_ERROR)
    .default(10),
  term: z
    .string("Term must be a string")
    .trim()
    .max(100, "Term must be at most 100 characters")
    .optional(),
  friend: z
    .enum(["true", "false"], FRIEND_ERROR)
    .transform((value) => value === "true")
    .optional(),
});
