import { Router } from "express";
import mongoose from "mongoose";
import { failure, success } from "../utils/apiResponse.ts";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) {
    res.status(503).json(failure(["Database is unavailable"]));
    return;
  }

  res.json(success({ status: "ok" }));
});
