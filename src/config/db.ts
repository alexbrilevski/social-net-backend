import mongoose from "mongoose";
import { User } from "../models/User.ts";
import { env } from "./env.ts";

export const connectToDatabase = async () => {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  // Wait for the unique indexes, so duplicates are impossible from the start.
  await User.init();
};

export const disconnectFromDatabase = () => mongoose.disconnect();
