import type { RequestHandler } from "express";
import { createCaptcha } from "../services/captchaService.ts";

export const getCaptchaUrl: RequestHandler = async (req, res) => {
  const { id, url } = await createCaptcha();
  req.session.captchaId = id;

  // The front end expects the url itself, without the usual response wrapper.
  res.set("Cache-Control", "no-store").json({ url });
};
