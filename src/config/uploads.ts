import path from "node:path";
import { env } from "./env.ts";

export const UPLOADS_DIR = path.resolve(env.UPLOADS_DIR);
export const UPLOADS_ROUTE = "/uploads";
