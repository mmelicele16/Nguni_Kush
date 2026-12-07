import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    // Keep Vitest's transform-cache writes outside the Next/Turbopack workspace watcher.
    fsModuleCachePath: join(tmpdir(), "nguni-kush-vitest-cache"),
  },
});
