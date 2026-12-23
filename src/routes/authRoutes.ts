import { Router } from "express";
import { login, logout, me, register } from "../controllers/authController.ts";

export const authRouter = Router();

authRouter.get("/me", me);
authRouter.post("/register", register);
authRouter.post("/login", login);
authRouter.delete("/login", logout);
// The original API also documents this way to sign out.
authRouter.post("/logout", logout);
