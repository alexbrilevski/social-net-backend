import { z } from "zod";

const envSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/social-net"),
    SESSION_SECRET: z
      .string("SESSION_SECRET is required")
      .min(32, "SESSION_SECRET must be at least 32 characters"),
    CLIENT_ORIGIN: z.url().default("http://localhost:3000"),
    PUBLIC_URL: z.url().optional(),
    UPLOADS_DIR: z.string().min(1).default("uploads"),
  })
  .transform((values) => ({
    ...values,
    PUBLIC_URL: values.PUBLIC_URL ?? `http://localhost:${values.PORT}`,
  }));

const result = envSchema.safeParse(process.env);

if (!result.success) {
  throw new Error(
    `Invalid environment variables:\n${z.prettifyError(result.error)}`,
  );
}

export const env = result.data;
