import type { Database, DatabaseTarget } from "./database.mjs";

export { Database, openDatabase, resolveDatabaseTarget } from "./database.mjs";
export type { DatabaseTarget, RunResult, SqlRow, SqlValue, Statement } from "./database.mjs";

/** Returns the application database immediately; connection, migrations and seed run on first use. */
export function getDevelopmentDatabase(): Database;
export function applyMigrations(database: Database): Promise<void>;
export function seedDevelopmentDatabase(database: Database): Promise<void>;
export function seedHeroCarouselFixtures(database: Database, storageRoot?: string): Promise<void>;
export function seedSyntheticCatalogue(database: Database, storageRoot?: string): Promise<void>;
