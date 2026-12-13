import { afterEach, describe, expect, it, vi } from "vitest";
import { isClientDemoRuntime, isLocalRuntimeEnabled } from "./runtime-mode";

function configure(env: Record<string, string | undefined>) {
  for (const key of ["NODE_ENV", "NGUNI_KUSH_CLIENT_DEMO", "NGUNI_KUSH_DB_PATH", "NGUNI_KUSH_DB_URL", "NGUNI_KUSH_DB_AUTH_TOKEN"]) vi.stubEnv(key, env[key]);
}

describe("runtime mode gate", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is enabled in development", () => {
    configure({ NODE_ENV: "development" });
    expect(isLocalRuntimeEnabled()).toBe(true);
    expect(isClientDemoRuntime()).toBe(false);
  });

  it("is closed in a plain production build", () => {
    configure({ NODE_ENV: "production" });
    expect(isLocalRuntimeEnabled()).toBe(false);
  });

  it("is closed outside development and production, even with the demo flag", () => {
    configure({ NODE_ENV: "test", NGUNI_KUSH_CLIENT_DEMO: "enabled", NGUNI_KUSH_DB_PATH: "/data/demo.sqlite" });
    expect(isLocalRuntimeEnabled()).toBe(false);
  });

  it.each(["true", "1", "ENABLED", "yes", ""])("rejects the loose flag value %j", (value) => {
    configure({ NODE_ENV: "production", NGUNI_KUSH_CLIENT_DEMO: value, NGUNI_KUSH_DB_PATH: "/data/demo.sqlite" });
    expect(isLocalRuntimeEnabled()).toBe(false);
  });

  it("requires a persistent database path", () => {
    configure({ NODE_ENV: "production", NGUNI_KUSH_CLIENT_DEMO: "enabled" });
    expect(isLocalRuntimeEnabled()).toBe(false);
    configure({ NODE_ENV: "production", NGUNI_KUSH_CLIENT_DEMO: "enabled", NGUNI_KUSH_DB_PATH: ":memory:" });
    expect(isLocalRuntimeEnabled()).toBe(false);
  });

  it("opens only with the exact flag plus a database path in production", () => {
    configure({ NODE_ENV: "production", NGUNI_KUSH_CLIENT_DEMO: "enabled", NGUNI_KUSH_DB_PATH: "/data/demo.sqlite" });
    expect(isClientDemoRuntime()).toBe(true);
    expect(isLocalRuntimeEnabled()).toBe(true);
  });

  it("accepts a hosted libSQL database with an auth token", () => {
    configure({ NODE_ENV: "production", NGUNI_KUSH_CLIENT_DEMO: "enabled", NGUNI_KUSH_DB_URL: "libsql://demo-example.turso.io", NGUNI_KUSH_DB_AUTH_TOKEN: "token" });
    expect(isClientDemoRuntime()).toBe(true);
    expect(isLocalRuntimeEnabled()).toBe(true);
  });

  it.each([
    ["no auth token", { NGUNI_KUSH_DB_URL: "libsql://demo-example.turso.io" }],
    ["a non-libSQL URL scheme", { NGUNI_KUSH_DB_URL: "file:/etc/demo.sqlite", NGUNI_KUSH_DB_AUTH_TOKEN: "token" }],
    ["a URL without a scheme", { NGUNI_KUSH_DB_URL: "demo-example.turso.io", NGUNI_KUSH_DB_AUTH_TOKEN: "token" }],
  ])("stays closed with %s even when a local path is also set", (_name, extra) => {
    configure({ NODE_ENV: "production", NGUNI_KUSH_CLIENT_DEMO: "enabled", NGUNI_KUSH_DB_PATH: "/data/demo.sqlite", ...extra });
    expect(isClientDemoRuntime()).toBe(false);
  });
});
