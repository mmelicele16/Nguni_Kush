import type { Database } from "./database.mjs";
import type { FileStore } from "./file-store.mjs";

export { Database, openDatabase, resolveDatabaseTarget } from "./database.mjs";
export type { DatabaseTarget, RunResult, SqlRow, SqlValue, Statement } from "./database.mjs";

/** Returns the application database immediately; connection, migrations and seed run on first use. */
export function getDevelopmentDatabase(): Database;
export function applyMigrations(database: Database): Promise<void>;
export function seedDevelopmentDatabase(database: Database): Promise<void>;
export function seedHeroCarouselFixtures(database: Database, storage?: string | FileStore): Promise<void>;
export function seedSyntheticCatalogue(database: Database, storage?: string | FileStore): Promise<void>;
