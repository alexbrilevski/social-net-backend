import type { ErrorRequestHandler, RequestHandler } from "express";
import { isHttpError } from "http-errors";
import { failure } from "../utils/apiResponse.ts";

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json(failure(["Resource not found"]));
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  // Only errors meant for the client are described in the response.
  if (isHttpError(error) && error.expose) {
    res.status(error.status).json(failure([error.message]));
    return;
  }

  console.error(error);
  res.status(500).json(failure(["Internal server error"]));
};
