import { tmpdir } from "node:os";
import path from "node:path";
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
      UPLOADS_DIR: path.join(tmpdir(), "social-net-test-uploads"),
      SESSION_SECRET: "test-secret-that-is-long-enough-for-tests",
    },
  },
});
