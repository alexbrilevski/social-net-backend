import { Router } from "express";
import { authRouter } from "./authRoutes.ts";
import { dialogsRouter } from "./dialogsRoutes.ts";
import { followRouter } from "./followRoutes.ts";
import { healthRouter } from "./healthRoutes.ts";
import { profileRouter } from "./profileRoutes.ts";
import { securityRouter } from "./securityRoutes.ts";
import { usersRouter } from "./usersRoutes.ts";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/profile", profileRouter);
apiRouter.use("/security", securityRouter);
apiRouter.use("/users", usersRouter);
apiRouter.use("/follow", followRouter);
apiRouter.use("/dialogs", dialogsRouter);
