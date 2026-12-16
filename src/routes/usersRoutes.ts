import { Router } from "express";
import { getUsers } from "../controllers/usersController.ts";

export const usersRouter = Router();

usersRouter.get("/", getUsers);
