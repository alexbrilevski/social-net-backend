import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    // Test files share one database, so they must not run at the same time.
    fileParallelism: false,
    env: {
      MONGODB_URI:
        process.env.TEST_MONGODB_URI ??
        "mongodb://127.0.0.1:27017/social-net-test",
      SESSION_SECRET: "test-secret-that-is-long-enough-for-tests",
    },
  },
});
