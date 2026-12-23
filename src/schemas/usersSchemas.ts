import { z } from "zod";
import { paginationSchema } from "./paginationSchema.ts";

const FRIEND_ERROR = "Friend must be true or false";

export const usersQuerySchema = paginationSchema.extend({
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
