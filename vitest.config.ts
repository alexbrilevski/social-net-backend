import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/globalSetup.ts"],
    setupFiles: ["tests/setup.ts"],
    // The first run downloads MongoDB, which can take a while.
    hookTimeout: 120_000,
    // Test files share one database, so they must not run at the same time.
    fileParallelism: false,
    env: {
      UPLOADS_DIR: path.join(tmpdir(), "social-net-test-uploads"),
      SESSION_SECRET: "test-secret-that-is-long-enough-for-tests",
    },
  },
});
