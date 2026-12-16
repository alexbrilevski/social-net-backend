import type { ZodError } from "zod";

export const getErrorMessages = (error: ZodError): string[] =>
  error.issues.map((issue) => issue.message);
