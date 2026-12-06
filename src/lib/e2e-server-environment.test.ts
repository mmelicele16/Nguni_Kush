import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { createE2EServerEnvironment } from "../../scripts/e2e-server-environment.mjs";

describe("isolated Playwright server environment", () => {
  it("does not inherit the interactive preview database or uploaded-media paths", () => {
    const projectRoot = "C:/projects/nguni-kush";
    const environment = createE2EServerEnvironment({
      projectRoot,
      runId: "isolated-test-run",
      environment: {
        NODE_ENV: "development",
        NGUNI_KUSH_DB_PATH: "C:/private/local-preview.sqlite",
        NGUNI_KUSH_MEDIA_PATH: "C:/private/local-preview-media",
      },
    });

    expect(environment.NGUNI_KUSH_DB_PATH).toBe(
      resolve(projectRoot, ".local/nguni-kush-e2e-isolated-test-run.sqlite"),
    );
    expect(environment.NGUNI_KUSH_MEDIA_PATH).toBe(
      resolve(projectRoot, ".local/nguni-kush-e2e-media-isolated-test-run"),
    );
    expect(environment.NGUNI_KUSH_DB_PATH).not.toBe("C:/private/local-preview.sqlite");
    expect(environment.NGUNI_KUSH_MEDIA_PATH).not.toBe("C:/private/local-preview-media");
  });

  it("permits explicit Playwright-only paths for an intentional local run", () => {
    const projectRoot = "C:/projects/nguni-kush";
    const environment = createE2EServerEnvironment({
      projectRoot,
      runId: "unused",
      environment: {
        NGUNI_KUSH_DB_PATH: "C:/private/local-preview.sqlite",
        NGUNI_KUSH_MEDIA_PATH: "C:/private/local-preview-media",
        PLAYWRIGHT_DATABASE_PATH: ".local/custom-e2e.sqlite",
        PLAYWRIGHT_MEDIA_DIRECTORY: ".local/custom-e2e-media",
      },
    });

    expect(environment.NGUNI_KUSH_DB_PATH).toBe(resolve(projectRoot, ".local/custom-e2e.sqlite"));
    expect(environment.NGUNI_KUSH_MEDIA_PATH).toBe(resolve(projectRoot, ".local/custom-e2e-media"));
  });
});
