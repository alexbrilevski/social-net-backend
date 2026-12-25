import mongoose from "mongoose";
import { Dialog } from "../models/Dialog.ts";
import { Follow } from "../models/Follow.ts";
import { Message } from "../models/Message.ts";
import { User } from "../models/User.ts";
import { env } from "./env.ts";

export const connectToDatabase = async () => {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  // Wait for the unique indexes, so duplicates are impossible from the start.
  await Promise.all(
    [User, Follow, Dialog, Message].map((model) => model.init()),
  );
};

export const disconnectFromDatabase = () => mongoose.disconnect();
