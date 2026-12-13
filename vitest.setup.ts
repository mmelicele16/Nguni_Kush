import { vi } from "vitest";

// Route handlers call connection() to opt out of build-time prerendering. Unit
// tests invoke the handlers directly, outside a Next.js request scope, where the
// real function throws, so it is a no-op here.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => undefined,
}));
