import type { DatabaseSync } from "node:sqlite";

export function getDevelopmentDatabase(): DatabaseSync;
export function applyMigrations(database: DatabaseSync): void;
export function seedDevelopmentDatabase(database: DatabaseSync): void;
