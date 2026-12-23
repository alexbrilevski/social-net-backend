import { z } from "zod";

const PAGE_ERROR = "Page must be a whole number from 1 to 1000000";
const COUNT_ERROR = "Count must be a whole number from 1 to 100";

export const messagesQuerySchema = z.object({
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
});

export const newMessagesQuerySchema = z.object({
  newerThen: z.coerce.date("NewerThen must be a date, such as 2026-12-23T10:00:00Z"),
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
