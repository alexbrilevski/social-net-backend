import { z } from "zod";

const PAGE_ERROR = "Page must be a whole number from 1 to 1000000";
const COUNT_ERROR = "Count must be a whole number from 1 to 100";

export const paginationSchema = z.object({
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
