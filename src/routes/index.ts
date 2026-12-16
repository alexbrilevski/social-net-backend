import { Router } from "express";
import { healthRouter } from "./healthRoutes.ts";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
