import { isLocalRuntimeEnabled } from "@/server/runtime-mode";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Database } from "@/data/sqlite/database.mjs";
import { regulatedFeatureLabels, isRegulatedFeatureEnabled } from "@/lib/compliance/regulated-features";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";

export interface SafeLocalAdministrationOverview {
  readonly applicationVersion: string;
  readonly runtime: "development" | "client-demo" | "unavailable";
  readonly database: { readonly engine: "SQLite"; readonly schemaVersion: number; readonly latestMigration: string; readonly migrationsApplied: number; readonly migrationsPending: number; readonly status: "current" | "pending"; readonly databaseSizeBytes: number };
  readonly localMediaSizeBytes: number;
  readonly dataset: { readonly branches: number; readonly localAccounts: number; readonly staffRecords: number; readonly neutralMerchandise: number; readonly heroSlides: number; readonly testOrders: number; readonly inventoryMovements: number };
  readonly commercialGates: readonly { readonly id: keyof typeof regulatedFeatureLabels; readonly label: string; readonly enabled: false }[];
}

interface OverviewOptions {
  readonly projectRoot?: string;
  readonly databasePath?: string;
  readonly mediaPath?: string;
}

async function tableExists(database: Database, name: string): Promise<boolean> {
  return Boolean(await database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));
}

async function count(database: Database, table: string, where = ""): Promise<number> {
  if (!await tableExists(database, table)) return 0;
  return Number((await database.prepare(`SELECT COUNT(*) AS total FROM ${table} ${where}`).get() as { total: number }).total);
}

function safeFileSize(path: string): number {
  try { return statSync(path).isFile() ? statSync(path).size : 0; } catch { return 0; }
}

function safeDirectorySize(path: string): number {
  try {
    return readdirSync(path, { withFileTypes: true }).reduce((total, entry) => {
      const child = join(path, entry.name);
      if (entry.isSymbolicLink()) return total;
      if (entry.isDirectory()) return total + safeDirectorySize(child);
      if (!entry.isFile()) return total;
      try { return total + statSync(child).size; } catch { return total; }
    }, 0);
  } catch { return 0; }
}

/** Returns only non-secret health metadata. Never returns environment values or filesystem paths. */
export async function getSafeLocalAdministrationOverview(
  database: Database = getDevelopmentDatabase(),
  options: OverviewOptions = {},
): Promise<SafeLocalAdministrationOverview> {
  const root = options.projectRoot ?? process.cwd();
  const migrationDirectory = join(root, "src", "data", "sqlite", "migrations");
  const migrationNames = readdirSync(migrationDirectory).filter((name) => /^\d+_.+\.sql$/.test(name)).sort();
  const appliedRows = await tableExists(database, "schema_migrations")
    ? await database.prepare("SELECT version,name FROM schema_migrations ORDER BY version").all() as Array<{ version: number; name: string }>
    : [];
  const applied = new Set(appliedRows.map((row) => Number(row.version)));
  const latest = appliedRows.at(-1);
  const gates = Object.entries(regulatedFeatureLabels).map(([id, label]) => ({
    id: id as keyof typeof regulatedFeatureLabels,
    label,
    enabled: isRegulatedFeatureEnabled(id as keyof typeof regulatedFeatureLabels),
  }));
  const databasePath = options.databasePath ?? process.env.NGUNI_KUSH_DB_PATH ?? join(root, ".local", "nguni-kush-development.sqlite");
  const mediaPath = options.mediaPath ?? process.env.NGUNI_KUSH_MEDIA_PATH ?? join(root, ".local", "media");

  return {
    applicationVersion: JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version as string,
    runtime: process.env.NODE_ENV === "development" ? "development" : isLocalRuntimeEnabled() ? "client-demo" : "unavailable",
    database: {
      engine: "SQLite",
      schemaVersion: latest ? Number(latest.version) : 0,
      latestMigration: latest?.name ?? "No migration applied",
      migrationsApplied: applied.size,
      migrationsPending: migrationNames.filter((name) => !applied.has(Number(name.split("_")[0]))).length,
      status: migrationNames.every((name) => applied.has(Number(name.split("_")[0]))) ? "current" : "pending",
      // libSQL runs local files in WAL mode, so recent writes sit in the -wal file until a checkpoint.
      databaseSizeBytes: safeFileSize(databasePath) + safeFileSize(`${databasePath}-wal`),
    },
    localMediaSizeBytes: safeDirectorySize(mediaPath),
    dataset: {
      branches: await count(database, "branches"),
      localAccounts: await count(database, "local_identities"),
      staffRecords: await count(database, "staff_members"),
      neutralMerchandise: await count(database, "local_synthetic_catalogue", "WHERE development_fixture=1"),
      heroSlides: await count(database, "hero_carousel_slides", "WHERE development_fixture=1"),
      testOrders: await count(database, "local_simulation_orders", "WHERE development_fixture=1"),
      inventoryMovements: await count(database, "local_inventory_movements"),
    },
    commercialGates: gates,
  };
}
