// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, openLocalDatabase } from "@/data/sqlite/database.mjs";
import { mkdtempSync } from "node:fs";
import { removeDirectory } from "@/test-support/remove-directory";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { BranchUpdate } from "@/features/management/domain/models";
import { applyMigrations, seedDevelopmentDatabase } from "./sqlite-core.mjs";
import { SqliteManagementDataSource } from "./sqlite-management-data-source";

const temporaryDirectories: string[] = [];
afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) removeDirectory(directory);
});

describe("local SQLite management adapter", () => {
  it("migrates and seeds the four development branches idempotently", async () => {
    const database = await openDatabase({ kind: "memory", url: ":memory:", label: ":memory:" });
    await applyMigrations(database);
    await seedDevelopmentDatabase(database);
    const source = new SqliteManagementDataSource(database);
    const branches = await source.listBranches({ includeInactive: true });
    expect(branches.map((branch) => branch.id)).toEqual([
      "development-branch-01", "development-branch-02", "development-branch-03", "development-branch-04",
    ]);
    expect(await database.prepare("SELECT version FROM schema_migrations ORDER BY version").all()).toEqual([{ version: 1 }, { version: 2 }, { version: 3 }, { version: 4 }, {version:5}, {version:6}, {version:7}, {version:8}, {version:9}, {version:10}, {version:11},{version:12},{version:13},{version:14},{version:15},{version:16},{ version: 17 }, { version: 18 }, { version: 19 }]);
    await source.updateBranch(branches[0].id, { ...branchInput(branches[0]), displayName: "Local renamed branch" });
    await seedDevelopmentDatabase(database);
    expect((await source.getBranch(branches[0].id))?.displayName).toBe("Local renamed branch");
    await database.close();
  });

  it("persists organization and branch updates across a database reopen and appends audit events", async () => {
    const directory = mkdtempSync(join(tmpdir(), "nguni-kush-sqlite-"));
    temporaryDirectories.push(directory);
    const databasePath = join(directory, "management.sqlite");
    let database = await openLocalDatabase(databasePath);
    await applyMigrations(database);
    await seedDevelopmentDatabase(database);
    const first = new SqliteManagementDataSource(database);
    const originalBranch = (await first.getBranch("development-branch-02"))!;
    const configuredHours = originalBranch.operatingHours.map((day, index) => index === 0 ? { ...day, opensAt: "09:00", closesAt: "17:00" } : day);
    await first.updateOrganization({ displayName: "Nguni_Kush local draft", address: "", contactEmail: "", contactPhone: "" },"Synthetic local operator (operator-test)");
    await first.updateBranch(originalBranch.id, { ...branchInput(originalBranch), address: "User-entered local address", operatingHours: configuredHours },"Synthetic local operator (operator-test)");
    await database.close();

    database = await openLocalDatabase(databasePath);
    await applyMigrations(database);
    const reopened = new SqliteManagementDataSource(database);
    expect((await reopened.getOrganization()).displayName).toBe("Nguni_Kush local draft");
    expect((await reopened.getBranch(originalBranch.id))?.address).toBe("User-entered local address");
    expect((await reopened.getBranch(originalBranch.id))?.operatingHours[0]).toMatchObject({ opensAt: "09:00", closesAt: "17:00" });
    const activity = await reopened.listActivity();
    expect(activity).toHaveLength(2);
    expect(activity.map((event) => event.scope).sort()).toEqual(["branch", "organization"]);
    expect(activity[0].actor).toBe("Synthetic local operator (operator-test)");
    await expect((async () => await database.prepare("DELETE FROM audit_events").run())()).rejects.toThrow("append-only");
    await database.close();
  });

  it("omits inactive branches from storefront scope while retaining them for management", async () => {
    const database = await openDatabase({ kind: "memory", url: ":memory:", label: ":memory:" });
    await applyMigrations(database);
    await seedDevelopmentDatabase(database);
    const source = new SqliteManagementDataSource(database);
    const branch = (await source.getBranch("development-branch-04"))!;
    await source.updateBranch(branch.id, { ...branchInput(branch), administrativeStatus: "inactive" });
    expect((await source.listBranches()).map((entry) => entry.id)).not.toContain(branch.id);
    expect((await source.listBranches({ includeInactive: true })).map((entry) => entry.id)).toContain(branch.id);
    await database.close();
  });
});

function branchInput(branch: NonNullable<Awaited<ReturnType<SqliteManagementDataSource["getBranch"]>>>): BranchUpdate {
  return {
    displayName: branch.displayName,
    address: branch.address,
    contactName: branch.contactName,
    contactEmail: branch.contactEmail,
    contactPhone: branch.contactPhone,
    administrativeStatus: branch.administrativeStatus,
    operatingHours: branch.operatingHours,
  };
}
