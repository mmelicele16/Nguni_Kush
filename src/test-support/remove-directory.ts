import { rmSync } from "node:fs";

/**
 * Best-effort removal of a temporary test directory.
 *
 * On Windows the SQLite client keeps a native file handle until it is garbage
 * collected, even after close(), so deleting a database that was just used can
 * fail with EPERM/EBUSY. The directories live in the OS temp folder, so a
 * leftover is harmless; any other failure is still reported.
 */
export function removeDirectory(path: string): void {
  try {
    rmSync(path, { recursive: true, force: true });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "EPERM" && code !== "EBUSY") throw error;
  }
}
