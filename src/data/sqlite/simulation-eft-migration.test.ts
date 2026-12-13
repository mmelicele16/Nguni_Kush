// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { openDatabase, type Database } from "@/data/sqlite/database.mjs";
import { describe, expect, it } from "vitest";

const directory = resolve("src/data/sqlite/migrations");
const files = readdirSync(directory).filter((name) => name.endsWith(".sql")).sort();

async function apply(database: Database, name: string) {
  await database.exec("BEGIN IMMEDIATE;");
  try { await database.exec(readFileSync(join(directory, name), "utf8")); await database.exec("COMMIT;"); } catch (error) { await database.exec("ROLLBACK;"); throw error; }
}

describe("migration 015 simulated EFT rebuild", () => {
  it("preserves pre-existing test orders, lines and append-only protection", async () => {
    const database = await openDatabase({ kind: "memory", url: ":memory:", label: ":memory:" });
    await database.exec("PRAGMA foreign_keys = ON;");
    for (const name of files.filter((file) => file < "015")) await apply(database, name);

    // An order recorded before the upgrade, with the parent rows it references.
    await database.exec("PRAGMA foreign_keys = OFF;");
    const branchStatus = (await database.prepare("SELECT sql FROM sqlite_master WHERE name='branches'").get() as { sql: string }).sql.match(/administrative_status[^']*'([a-z_]+)'/)?.[1] ?? "active";
    await database.prepare("INSERT INTO branches(id,display_name,administrative_status,operating_hours_json,updated_at) VALUES('development-branch-01','Placeholder 01',?,'{}','2026-12-01T00:00:00.000Z')").run(branchStatus);
    await database.prepare("INSERT INTO local_identities(id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES('i1','tester@ngunikush.test','x','x','{}','active','2026-12-01T00:00:00.000Z','2026-12-01T00:00:00.000Z')").run();
    await database.prepare("INSERT INTO local_synthetic_catalogue(product_information_id,synthetic_price_zar_cents,inventory_item_id) VALUES('pim-x',500,'inv-x')").run();
    await database.prepare("INSERT INTO local_simulation_orders(id,reference,identity_id,branch_id,idempotency_key,customer_label,customer_email,status,payment_outcome,subtotal_zar_cents,discount_zar_cents,total_zar_cents,bundle_rule,created_at) VALUES('o1','TEST-1','i1','development-branch-01','k1','Tester','t@example.test','simulated_success','succeeded',1000,0,1000,'rule','2026-12-01T00:00:00.000Z')").run();
    await database.prepare("INSERT INTO local_simulation_order_lines VALUES('o1','pim-x','REF','Name','Cat','img.webp',500,2,1000)").run();
    await database.exec("PRAGMA foreign_keys = ON;");
    const fkBefore = (await database.prepare("PRAGMA foreign_key_check").all()).length;

    await apply(database, files.find((file) => file.startsWith("015"))!);

    expect(await database.prepare("SELECT id,status,payment_outcome,payment_method,total_zar_cents FROM local_simulation_orders").all())
      .toEqual([{ id: "o1", status: "simulated_success", payment_outcome: "succeeded", payment_method: "simulated_outcome", total_zar_cents: 1000 }]);
    expect(await database.prepare("SELECT order_id,quantity,line_total_zar_cents FROM local_simulation_order_lines").all()).toEqual([{ order_id: "o1", quantity: 2, line_total_zar_cents: 1000 }]);
    expect((await database.prepare("PRAGMA foreign_key_check").all()).length).toBe(fkBefore);
    expect(async () => await database.prepare("DELETE FROM local_simulation_orders").run()).toThrow(/append-only/);
    expect(async () => await database.prepare("UPDATE local_simulation_order_lines SET quantity=1").run()).toThrow(/immutable/);
    // An EFT outcome is only valid together with the EFT method and status.
    expect(async () => await database.prepare("INSERT INTO local_simulation_orders(id,reference,identity_id,branch_id,idempotency_key,customer_label,customer_email,status,payment_outcome,payment_method,subtotal_zar_cents,discount_zar_cents,total_zar_cents,bundle_rule,created_at) VALUES('o2','TEST-2','i1','development-branch-01','k2','Tester','t@example.test','simulated_success','eft_pending','simulated_eft',0,0,0,'rule','2026-12-01T00:00:00.000Z')").run()).toThrow(/CHECK/);
    await database.close();
  });
});
