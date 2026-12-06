import { randomUUID } from "node:crypto";
import { join, resolve } from "node:path";

/**
 * Build the environment for a disposable Playwright server. The normal local
 * app's NGUNI_KUSH_DB_PATH and NGUNI_KUSH_MEDIA_PATH are deliberately ignored
 * so browser tests cannot mutate the developer's active preview data.
 */
/** @param {{ environment?: Record<string, string | undefined>, projectRoot?: string, runId?: string }} [options] */
export function createE2EServerEnvironment({
  environment = process.env,
  projectRoot = process.cwd(),
  runId = randomUUID(),
} = {}) {
  const localRoot = join(projectRoot, ".local");
  const databasePath = environment.PLAYWRIGHT_DATABASE_PATH
    ? resolve(projectRoot, environment.PLAYWRIGHT_DATABASE_PATH)
    : join(localRoot, `nguni-kush-e2e-${runId}.sqlite`);
  const mediaPath = environment.PLAYWRIGHT_MEDIA_DIRECTORY
    ? resolve(projectRoot, environment.PLAYWRIGHT_MEDIA_DIRECTORY)
    : join(localRoot, `nguni-kush-e2e-media-${runId}`);

  return {
    ...environment,
    NEXT_DIST_DIR: environment.PLAYWRIGHT_NEXT_DIST_DIR ?? ".next-e2e",
    NGUNI_KUSH_DB_PATH: databasePath,
    NGUNI_KUSH_MEDIA_PATH: mediaPath,
  };
}
