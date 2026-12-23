import mongoose from "mongoose";
import { afterAll, afterEach } from "vitest";
import { connectToDatabase, disconnectFromDatabase } from "../src/config/db.ts";

// Connects before the test file is loaded, because creating the app needs it.
await connectToDatabase();

afterEach(async () => {
  const collections = (await mongoose.connection.db?.collections()) ?? [];
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
  await disconnectFromDatabase();
});
