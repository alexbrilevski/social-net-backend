import { z } from "zod";
import { paginationSchema } from "./paginationSchema.ts";

export const messagesQuerySchema = paginationSchema;

export const newMessagesQuerySchema = z.object({
  newerThen: z.coerce.date(
    "NewerThen must be a date, such as 2026-12-23T10:00:00Z",
  ),
});

export const sendMessageSchema = z.object(
  {
    body: z
      .string("Message is required")
      .trim()
      .min(1, "Message is required")
      .max(1000, "Message must be at most 1000 characters"),
  },
  "Request body is required",
);
