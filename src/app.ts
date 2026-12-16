import cors from "cors";
import express from "express";
import { env } from "./config/env.ts";
import { createSessionMiddleware } from "./config/session.ts";
import { UPLOADS_DIR, UPLOADS_ROUTE } from "./config/uploads.ts";
import { errorHandler, notFoundHandler } from "./middleware/errorHandlers.ts";
import { apiRouter } from "./routes/index.ts";

// Sessions are stored in MongoDB, so connect to it before creating the app.
export const createApp = () => {
  const app = express();

  app.disable("x-powered-by");

  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  app.use(
    UPLOADS_ROUTE,
    express.static(UPLOADS_DIR, { index: false, immutable: true, maxAge: "1y" }),
  );
  app.use(express.json());
  app.use(createSessionMiddleware());

  app.use("/api/1.0", apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
