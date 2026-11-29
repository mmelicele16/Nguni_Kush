import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const databaseKey = Symbol.for("nguni-kush.local-development.sqlite");
const seed = JSON.parse(readFileSync(resolve("src/data/sqlite/development-seed.json"), "utf8"));

export function getDevelopmentDatabase() {
  const globalStore = globalThis;
  if (globalStore[databaseKey]) return globalStore[databaseKey];

  const configuredPath = process.env.NGUNI_KUSH_DB_PATH;
  const databasePath = configuredPath || join(process.cwd(), ".local", "nguni-kush-development.sqlite");
  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });

  const database = new DatabaseSync(databasePath);
  database.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  if (databasePath !== ":memory:") database.exec("PRAGMA journal_mode = WAL;");
  applyMigrations(database);
  seedDevelopmentDatabase(database);
  globalStore[databaseKey] = database;
  return database;
}

export function applyMigrations(database) {
  database.exec("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY NOT NULL, name TEXT NOT NULL, applied_at TEXT NOT NULL);");
  const migrationDirectory = resolve("src/data/sqlite/migrations");
  const migrationFiles = readdirSync(migrationDirectory).filter((name) => name.endsWith(".sql")).sort();
  for (const name of migrationFiles) {
    const version = Number(name.split("_")[0]);
    const alreadyApplied = database.prepare("SELECT version FROM schema_migrations WHERE version = ?").get(version);
    if (alreadyApplied) continue;
    const sql = readFileSync(join(migrationDirectory, name), "utf8");
    database.exec("BEGIN IMMEDIATE;");
    try {
      database.exec(sql);
      database.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)").run(version, name, new Date().toISOString());
      database.exec("COMMIT;");
    } catch (error) {
      database.exec("ROLLBACK;");
      throw error;
    }
  }
}

export function seedDevelopmentDatabase(database) {
  const now = new Date().toISOString();
  database.prepare("INSERT INTO organizations (id, display_name, address, contact_email, contact_phone, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING")
    .run(seed.organization.id, seed.organization.displayName, seed.organization.address, seed.organization.contactEmail, seed.organization.contactPhone, now);

  const insertBranch = database.prepare("INSERT INTO branches (id, display_name, address, contact_name, contact_email, contact_phone, administrative_status, operating_hours_json, updated_at) VALUES (?, ?, '', '', '', '', 'active', ?, ?) ON CONFLICT(id) DO NOTHING");
  const emptyHours = JSON.stringify(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => ({ day, closed: false, opensAt: "", closesAt: "" })));
  for (const branch of seed.branches) insertBranch.run(branch.id, branch.displayName, emptyHours, now);

  // These rows are clearly marked neutral merchandise fixtures. ON CONFLICT
  // preserves branch quantities and thresholds changed during local testing.
  if (database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='local_branch_inventory'").get()) {
    database.prepare("INSERT INTO local_branch_inventory(item_id,branch_id,on_hand,low_stock_threshold,updated_at) SELECT item.id,branch.id,0,0,? FROM local_inventory_items item CROSS JOIN branches branch WHERE 1 ON CONFLICT(item_id,branch_id) DO NOTHING").run(now);
  }
}
