import cors from "cors";
import express from "express";
import { env } from "./config/env.ts";
import { errorHandler, notFoundHandler } from "./middleware/errorHandlers.ts";
import { apiRouter } from "./routes/index.ts";

export const app = express();

app.disable("x-powered-by");

app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json());

app.use("/api/1.0", apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);
