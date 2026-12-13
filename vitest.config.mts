import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // Keep native SQLite and password-hash integration tests from exhausting
    // local Windows worker resources under Vitest's machine-wide default.
    maxWorkers: 4,
    // Keep Vitest's transform-cache writes outside the Next/Turbopack workspace watcher.
    fsModuleCachePath: join(tmpdir(), "nguni-kush-vitest-cache"),
  },
});
