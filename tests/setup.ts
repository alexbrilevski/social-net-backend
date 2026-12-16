import mongoose from "mongoose";
import { afterAll, afterEach } from "vitest";
import { connectToDatabase, disconnectFromDatabase } from "../src/config/db.ts";

// Connects before the test file is loaded, because creating the app needs it.
await connectToDatabase();

// Tests delete all data, so never let them run on a real database.
if (!mongoose.connection.name.endsWith("-test")) {
  await disconnectFromDatabase();
  throw new Error("The test database name must end with '-test'");
}

afterEach(async () => {
  const collections = (await mongoose.connection.db?.collections()) ?? [];
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
  await disconnectFromDatabase();
});
