import type { RequestHandler } from "express";
import multer, { MulterError } from "multer";
import { failure } from "../utils/apiResponse.ts";

const MAX_FILE_SIZE_MB = 10;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_MB * 1024 * 1024, files: 1, fields: 0 },
}).single("image");

// Reads one file from the "image" field into req.file.
export const uploadImage: RequestHandler = (req, res, next) => {
  upload(req, res, (error: unknown) => {
    if (error instanceof MulterError && error.code === "LIMIT_FILE_SIZE") {
      res.json(failure([`Image must be at most ${MAX_FILE_SIZE_MB} MB`]));
      return;
    }
    if (error || !req.file) {
      res.json(failure(["Send one image in the 'image' field"]));
      return;
    }
    next();
  });
};
