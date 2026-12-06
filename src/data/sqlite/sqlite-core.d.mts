import type { DatabaseSync } from "node:sqlite";

export function getDevelopmentDatabase(): DatabaseSync;
export function applyMigrations(database: DatabaseSync): void;
export function seedDevelopmentDatabase(database: DatabaseSync): void;
export function seedHeroCarouselFixtures(database: DatabaseSync, storageRoot?: string): void;
export function seedSyntheticCatalogue(database: DatabaseSync, storageRoot?: string): void;
