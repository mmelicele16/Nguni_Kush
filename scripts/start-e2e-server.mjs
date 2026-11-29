import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";

const nextCli = resolve("node_modules/next/dist/bin/next");
const testDatabase = resolve(`.local/nguni-kush-e2e-${randomUUID()}.sqlite`);
const testMediaDirectory = resolve(`.local/nguni-kush-e2e-media-${randomUUID()}`);
const nextDistDir = process.env.PLAYWRIGHT_NEXT_DIST_DIR ?? ".next-e2e";
const server = spawn(process.execPath, [nextCli, "dev", ...process.argv.slice(2)], {
  env: { ...process.env, NEXT_DIST_DIR: nextDistDir, NGUNI_KUSH_DB_PATH: process.env.NGUNI_KUSH_DB_PATH ?? testDatabase, NGUNI_KUSH_MEDIA_PATH: process.env.NGUNI_KUSH_MEDIA_PATH ?? testMediaDirectory },
  stdio: "inherit",
  windowsHide: true,
});

const forwardSignal = (signal) => server.kill(signal);
process.once("SIGINT", () => forwardSignal("SIGINT"));
process.once("SIGTERM", () => forwardSignal("SIGTERM"));

server.once("error", (error) => {
  console.error("Unable to start the isolated Next.js E2E server:", error);
  process.exitCode = 1;
});
server.once("exit", (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
