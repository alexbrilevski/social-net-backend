import type { RequestHandler } from "express";
import { mongo } from "mongoose";
import { closeChatConnections } from "../chat/chatServer.ts";
import { REMEMBER_ME_MS, SESSION_COOKIE_NAME } from "../config/session.ts";
import { caseInsensitive, User } from "../models/User.ts";
import { loginSchema, registerSchema } from "../schemas/authSchemas.ts";
import { checkCaptcha } from "../services/captchaService.ts";
import {
  countLoginAttempt,
  MAX_ATTEMPTS_WITHOUT_CAPTCHA,
  resetLoginAttempts,
} from "../services/loginAttemptsService.ts";
import { failure, ResultCode, success } from "../utils/apiResponse.ts";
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
  const { email, password, rememberMe, captcha } = result.data;

  const user = await User.findOne({ email })
    .collation(caseInsensitive)
    .select("+passwordHash");

  // Counting before checking the password keeps the limit exact even when
  // many requests arrive at once.
  const attemptsKey = user?.id ?? email.toLowerCase();
  const attempts = await countLoginAttempt(attemptsKey);

  if (attempts > MAX_ATTEMPTS_WITHOUT_CAPTCHA) {
    const isCaptchaCorrect =
      captcha !== "" && (await checkCaptcha(req.session.captchaId, captcha));
    if (!isCaptchaCorrect) {
      const message = captcha
        ? "Incorrect symbols from the image"
        : "Enter the symbols from the image";
      res.json(failure([message], ResultCode.CaptchaIsRequired));
      return;
    }
  }

  const isPasswordCorrect = await verifyPassword(password, user?.passwordHash);
  if (!user || !isPasswordCorrect) {
    // Asks for the captcha as soon as the next attempt will need it.
    const resultCode =
      attempts >= MAX_ATTEMPTS_WITHOUT_CAPTCHA
        ? ResultCode.CaptchaIsRequired
        : ResultCode.Error;
    res.json(failure(["Incorrect email or password"], resultCode));
    return;
  }

  await resetLoginAttempts(attemptsKey);

  // A new session id on login protects against session fixation.
  await regenerateSession(req);
  req.session.userId = user.id;
  if (rememberMe) {
    req.session.cookie.maxAge = REMEMBER_ME_MS;
  }

  res.json(success({ userId: user.id }));
};

export const logout: RequestHandler = async (req, res) => {
  const { sessionID } = req;
  await destroySession(req);
  closeChatConnections(sessionID);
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
