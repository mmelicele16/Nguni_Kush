import { afterEach, describe, expect, it, vi } from "vitest";
import { isSameOriginRequest, requestProtocol } from "./local-auth";

const request = (headers: Record<string, string>, url = "http://app.internal:3000/api/dev/auth/sign-in") => new Request(url, { method: "POST", headers });
const demo = () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NGUNI_KUSH_CLIENT_DEMO", "enabled");
  vi.stubEnv("NGUNI_KUSH_DB_PATH", "/data/demo.sqlite");
};

describe("same-origin check", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("accepts a matching origin without any proxy headers", () => {
    expect(isSameOriginRequest(request({ origin: "http://app.internal:3000" }))).toBe(true);
  });

  it("rejects a missing or foreign origin", () => {
    expect(isSameOriginRequest(request({}))).toBe(false);
    expect(isSameOriginRequest(request({ origin: "https://evil.example" }))).toBe(false);
  });

  it("ignores forwarded headers outside the hosted client demo", () => {
    vi.stubEnv("NODE_ENV", "development");
    const forged = request({ origin: "https://demo.example.test", "x-forwarded-proto": "https", "x-forwarded-host": "demo.example.test" });
    expect(isSameOriginRequest(forged)).toBe(false);
    expect(requestProtocol(forged)).toBe("http");
  });

  it("honours the proxy's forwarded origin in the hosted client demo", () => {
    demo();
    const proxied = request({ origin: "https://demo.example.test", "x-forwarded-proto": "https", "x-forwarded-host": "demo.example.test" });
    expect(isSameOriginRequest(proxied)).toBe(true);
    expect(requestProtocol(proxied)).toBe("https");
  });

  it("still rejects a foreign origin in the hosted client demo", () => {
    demo();
    const foreign = request({ origin: "https://evil.example", "x-forwarded-proto": "https", "x-forwarded-host": "demo.example.test" });
    expect(isSameOriginRequest(foreign)).toBe(false);
  });
});
