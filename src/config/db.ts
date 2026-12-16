import mongoose from "mongoose";
import { env } from "./env.ts";

export const connectToDatabase = () =>
  mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

export const disconnectFromDatabase = () => mongoose.disconnect();
