import { z } from "zod";

export const registerSchema = z.object(
  {
    email: z
      .string("Email is required")
      .trim()
      .max(254, "Email is too long")
      .pipe(z.email("Email is invalid")),
    login: z
      .string("Login is required")
      .trim()
      .regex(
        /^[A-Za-z0-9_-]{3,30}$/,
        "Login must be 3-30 characters: letters, digits, '_' or '-'",
      ),
    password: z
      .string("Password is required")
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters"),
  },
  "Request body is required",
);

export const loginSchema = z.object(
  {
    email: z
      .string("Email is required")
      .trim()
      .min(1, "Email is required")
      .max(254, "Incorrect email or password"),
    password: z
      .string("Password is required")
      .min(1, "Password is required")
      .max(128, "Incorrect email or password"),
    rememberMe: z
      .boolean("Remember me must be true or false")
      .nullish()
      .transform((value) => value ?? false),
    captcha: z
      .string("Captcha must be a string")
      .trim()
      .nullish()
      .transform((value) => value ?? ""),
  },
  "Request body is required",
);
