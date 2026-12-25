import { Router } from "express";
import { getCaptchaUrl } from "../controllers/securityController.ts";

export const securityRouter = Router();

securityRouter.get("/get-captcha-url", getCaptchaUrl);
