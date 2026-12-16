import type { RequestHandler } from "express";
import { mongo } from "mongoose";
import { REMEMBER_ME_MS, SESSION_COOKIE_NAME } from "../config/session.ts";
import { caseInsensitive, User } from "../models/User.ts";
import { loginSchema, registerSchema } from "../schemas/authSchemas.ts";
import { failure, success } from "../utils/apiResponse.ts";
import { hashPassword, verifyPassword } from "../utils/password.ts";
import { destroySession, regenerateSession } from "../utils/session.ts";
import { getErrorMessages } from "../utils/validation.ts";

const DUPLICATE_KEY_ERROR_CODE = 11000;
const EMAIL_TAKEN = "Email is already in use";
const LOGIN_TAKEN = "Login is already in use";

// Expected failures return HTTP 200 with a non-zero resultCode, because the
// front end reads the messages only from successful HTTP responses.

export const register: RequestHandler = async (req, res) => {
  const result = registerSchema.safeParse(req.body);
  if (!result.success) {
    res.json(failure(getErrorMessages(result.error)));
    return;
  }
  const { email, login, password } = result.data;

  const [emailTaken, loginTaken] = await Promise.all([
    User.exists({ email }).collation(caseInsensitive),
    User.exists({ login }).collation(caseInsensitive),
  ]);
  if (emailTaken || loginTaken) {
    const messages = [];
    if (emailTaken) messages.push(EMAIL_TAKEN);
    if (loginTaken) messages.push(LOGIN_TAKEN);
    res.json(failure(messages));
    return;
  }

  const passwordHash = await hashPassword(password);
  try {
    const user = await User.create({ email, login, passwordHash });
    res.json(success({ userId: user.id }));
  } catch (error) {
    // Another request took the email or login after the check above.
    if (
      error instanceof mongo.MongoServerError &&
      error.code === DUPLICATE_KEY_ERROR_CODE
    ) {
      const isEmail = "email" in (error.keyPattern ?? {});
      res.json(failure([isEmail ? EMAIL_TAKEN : LOGIN_TAKEN]));
      return;
    }
    throw error;
  }
};

export const login: RequestHandler = async (req, res) => {
  const result = loginSchema.safeParse(req.body);
  if (!result.success) {
    res.json(failure(getErrorMessages(result.error)));
    return;
  }
  const { email, password, rememberMe } = result.data;

  const user = await User.findOne({ email })
    .collation(caseInsensitive)
    .select("+passwordHash");
  const isPasswordCorrect = await verifyPassword(password, user?.passwordHash);
  if (!user || !isPasswordCorrect) {
    res.json(failure(["Incorrect email or password"]));
    return;
  }

  // A new session id on login protects against session fixation.
  await regenerateSession(req);
  req.session.userId = user.id;
  if (rememberMe) {
    req.session.cookie.maxAge = REMEMBER_ME_MS;
  }

  res.json(success({ userId: user.id }));
};

export const logout: RequestHandler = async (req, res) => {
  await destroySession(req);
  res.clearCookie(SESSION_COOKIE_NAME);
  res.json(success({}));
};

export const me: RequestHandler = async (req, res) => {
  const { userId } = req.session;
  const user = userId === undefined ? null : await User.findById(userId);
  if (!user) {
    res.json(failure(["You are not authorized"]));
    return;
  }

  res.json(success({ id: user.id, email: user.email, login: user.login }));
};
