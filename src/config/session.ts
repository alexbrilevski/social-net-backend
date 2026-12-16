import MongoStore from "connect-mongo";
import session from "express-session";
import mongoose from "mongoose";
import { env } from "./env.ts";

declare module "express-session" {
  interface SessionData {
    userId: string;
    captchaId: string;
  }
}

export const SESSION_COOKIE_NAME = "sid";
export const REMEMBER_ME_MS = 30 * 24 * 60 * 60 * 1000;

// Used when "remember me" is off: the cookie lasts until the browser closes,
// and the stored session is removed after a day without requests.
const DEFAULT_SESSION_TTL_SECONDS = 24 * 60 * 60;

// Uses the Mongoose connection, so call it after connecting to the database.
export const createSessionMiddleware = () =>
  session({
    name: SESSION_COOKIE_NAME,
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax", secure: "auto" },
    store: MongoStore.create({
      client: mongoose.connection.getClient(),
      dbName: mongoose.connection.name,
      ttl: DEFAULT_SESSION_TTL_SECONDS,
    }),
  });
