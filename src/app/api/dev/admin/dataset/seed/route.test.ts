import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  isLocalAuthAvailable: vi.fn(),
  validateCsrf: vi.fn(),
  getRequestPrincipal: vi.fn(),
  getDevelopmentDatabase: vi.fn(),
  seedDevelopmentDatabase: vi.fn(),
  seedHeroCarouselFixtures: vi.fn(),
  seedSyntheticCatalogue: vi.fn(),
  auditRun: vi.fn(),
}));

vi.mock("@/features/identity/server/local-auth", () => ({
  isLocalAuthAvailable: mocks.isLocalAuthAvailable,
  validateCsrf: mocks.validateCsrf,
  getRequestPrincipal: mocks.getRequestPrincipal,
}));
vi.mock("@/data/sqlite/sqlite-core.mjs", () => ({
  getDevelopmentDatabase: mocks.getDevelopmentDatabase,
  seedDevelopmentDatabase: mocks.seedDevelopmentDatabase,
  seedHeroCarouselFixtures: mocks.seedHeroCarouselFixtures,
  seedSyntheticCatalogue: mocks.seedSyntheticCatalogue,
}));

import { POST } from "./route";

function request() {
  return new Request("http://localhost/api/dev/admin/dataset/seed", {
    method: "POST",
    headers: { origin: "http://localhost", cookie: "nguni_dev_session=session; nguni_dev_csrf=csrf", "x-csrf-token": "csrf" },
  });
}

describe("local development dataset administration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isLocalAuthAvailable.mockReturnValue(true);
    mocks.validateCsrf.mockReturnValue(true);
    mocks.getRequestPrincipal.mockResolvedValue({ identityId: "admin", roleIds: ["system-administrator"] });
    mocks.getDevelopmentDatabase.mockReturnValue({ prepare: () => ({ run: mocks.auditRun }) });
  });

  it("denies the endpoint outside development before reading the principal", async () => {
    mocks.isLocalAuthAvailable.mockReturnValue(false);
    const response = await POST(request());
    expect(response.status).toBe(404);
    expect(mocks.getRequestPrincipal).not.toHaveBeenCalled();
    expect(mocks.seedDevelopmentDatabase).not.toHaveBeenCalled();
  });

  it("denies a non-system administrator without running any seed operation", async () => {
    mocks.getRequestPrincipal.mockResolvedValue({ identityId: "branch-user", roleIds: ["branch-manager"] });
    const response = await POST(request());
    expect(response.status).toBe(403);
    expect(mocks.seedDevelopmentDatabase).not.toHaveBeenCalled();
    expect(mocks.auditRun).not.toHaveBeenCalled();
  });

  it("runs the idempotent local seed operations and records the authorized action", async () => {
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(mocks.seedDevelopmentDatabase).toHaveBeenCalledOnce();
    expect(mocks.seedHeroCarouselFixtures).toHaveBeenCalledOnce();
    expect(mocks.seedSyntheticCatalogue).toHaveBeenCalledOnce();
    expect(mocks.auditRun).toHaveBeenCalledOnce();
    expect(await response.json()).toMatchObject({ message: expect.stringContaining("Existing edits") });
  });
});
