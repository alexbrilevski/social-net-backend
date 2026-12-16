import { Router } from "express";
import { authRouter } from "./authRoutes.ts";
import { healthRouter } from "./healthRoutes.ts";
import { profileRouter } from "./profileRoutes.ts";
import { securityRouter } from "./securityRoutes.ts";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/profile", profileRouter);
apiRouter.use("/security", securityRouter);
