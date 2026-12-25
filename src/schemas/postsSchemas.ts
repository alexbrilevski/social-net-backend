import { z } from "zod";

export const createPostSchema = z.object(
  {
    postText: z
      .string("Post text is required")
      .trim()
      .min(1, "Post text is required")
      .max(1000, "Post text must be at most 1000 characters"),
  },
  "Request body is required",
);
