import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { createE2EServerEnvironment } from "./e2e-server-environment.mjs";

const nextCli = resolve("node_modules/next/dist/bin/next");
const server = spawn(process.execPath, [nextCli, "dev", ...process.argv.slice(2)], {
  env: createE2EServerEnvironment(),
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
