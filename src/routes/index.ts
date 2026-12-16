import { Router } from "express";
import { authRouter } from "./authRoutes.ts";
import { healthRouter } from "./healthRoutes.ts";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
