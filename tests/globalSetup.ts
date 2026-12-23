import { MongoMemoryServer } from "mongodb-memory-server";

// Starts a temporary MongoDB for the whole test run, so tests never touch a
// real database. The test processes start after this and inherit the address.
export default async function setup() {
  const mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri("social-net");

  return async () => {
    await mongo.stop();
  };
}
