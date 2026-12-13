import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, type Database } from "@/data/sqlite/database.mjs";
import { applyMigrations, seedDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { getSafeLocalAdministrationOverview } from "./local-administration";

describe("safe local administration diagnostics", () => {
  let database: Database | undefined;
  afterEach(() => { database?.close(); database = undefined; });

  it("reports migration, fixture and feature-gate state without secret values or paths", async () => {
    database = await openDatabase({ kind: "memory", url: ":memory:", label: ":memory:" });
    await database.exec("PRAGMA foreign_keys=ON;");
    await applyMigrations(database);
    await seedDevelopmentDatabase(database);

    const overview = await getSafeLocalAdministrationOverview(database, {
          projectRoot: process.cwd(),
          databasePath: ":memory:",
          mediaPath: "C:/private/local-media-path",
        });
    const serialized = JSON.stringify(overview);

    expect(overview.database.engine).toBe("SQLite");
    expect(overview.database.status).toBe("current");
    expect(overview.database.migrationsPending).toBe(0);
    expect(overview.dataset.branches).toBe(4);
    expect(overview.dataset.neutralMerchandise).toBe(0);
    expect(overview.commercialGates.every((gate) => gate.enabled === false)).toBe(true);
    expect(serialized).not.toContain("private/local-media-path");
    expect(serialized).not.toMatch(/password|secret|token|credential/i);
  });
});
