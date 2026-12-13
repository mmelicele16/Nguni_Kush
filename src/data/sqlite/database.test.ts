import { describe, expect, it } from "vitest";
import { openLocalDatabase, resolveDatabaseTarget } from "@/data/sqlite/database.mjs";

async function memory() {
  const database = await openLocalDatabase(":memory:");
  await database.exec("CREATE TABLE note (id INTEGER PRIMARY KEY, body TEXT NOT NULL, data BLOB);");
  return database;
}

describe("libSQL database wrapper", () => {
  it("returns plain rows, numeric counts and Buffer BLOBs", async () => {
    const database = await memory();
    const insert = await database.prepare("INSERT INTO note (body, data) VALUES (?, ?)").run("hello", Buffer.from([1, 2, 3]));
    expect(insert).toEqual({ changes: 1, lastInsertRowid: 1 });
    const row = await database.prepare("SELECT id, body, data FROM note WHERE id = ?").get(1);
    expect(row).toEqual({ id: 1, body: "hello", data: expect.anything() });
    expect(Buffer.from(row!.data as ArrayBuffer)).toEqual(Buffer.from([1, 2, 3]));
    expect(await database.prepare("SELECT COUNT(*) AS n FROM note").get()).toEqual({ n: 1 });
    expect(await database.prepare("SELECT id FROM note WHERE id = 99").get()).toBeUndefined();
  });

  it("commits a transaction and routes helper queries through it", async () => {
    const database = await memory();
    // The helper never receives the transaction, as with data-source methods that call this.db.
    const helper = () => database.prepare("INSERT INTO note (body) VALUES (?)").run("inside");
    await database.transaction(async () => { await helper(); await helper(); });
    expect(await database.prepare("SELECT COUNT(*) AS n FROM note").get()).toEqual({ n: 2 });
  });

  it("rolls back every statement when the callback throws", async () => {
    const database = await memory();
    await expect(database.transaction(async () => {
      await database.prepare("INSERT INTO note (body) VALUES ('kept?')").run();
      throw new Error("boom");
    })).rejects.toThrow("boom");
    expect(await database.prepare("SELECT COUNT(*) AS n FROM note").get()).toEqual({ n: 0 });
  });

  it("joins a nested transaction instead of opening a second one", async () => {
    const database = await memory();
    await expect(database.transaction(async () => {
      await database.transaction(async () => { await database.prepare("INSERT INTO note (body) VALUES ('nested')").run(); });
      throw new Error("outer failed");
    })).rejects.toThrow("outer failed");
    expect(await database.prepare("SELECT COUNT(*) AS n FROM note").get()).toEqual({ n: 0 });
  });

  it("enforces constraints inside a transaction and leaves earlier work rolled back", async () => {
    const database = await memory();
    await expect(database.transaction(async () => {
      await database.prepare("INSERT INTO note (body) VALUES ('one')").run();
      await database.prepare("INSERT INTO note (body) VALUES (NULL)").run();
    })).rejects.toThrow();
    expect(await database.prepare("SELECT COUNT(*) AS n FROM note").get()).toEqual({ n: 0 });
  });

  it("applies a batch atomically", async () => {
    const database = await memory();
    await database.batch([["INSERT INTO note (body) VALUES (?)", "a"], ["INSERT INTO note (body) VALUES (?)", "b"]]);
    expect(await database.prepare("SELECT COUNT(*) AS n FROM note").get()).toEqual({ n: 2 });
    await expect(database.batch([["INSERT INTO note (body) VALUES (?)", "c"], ["INSERT INTO note (body) VALUES (NULL)"]])).rejects.toThrow();
    expect(await database.prepare("SELECT COUNT(*) AS n FROM note").get()).toEqual({ n: 2 });
  });
});

describe("database target resolution", () => {
  it("prefers a hosted URL and validates its scheme", () => {
    expect(resolveDatabaseTarget({ NGUNI_KUSH_DB_URL: "libsql://demo.turso.io", NGUNI_KUSH_DB_AUTH_TOKEN: "t", NGUNI_KUSH_DB_PATH: "x.sqlite" })).toMatchObject({ kind: "remote", url: "libsql://demo.turso.io", authToken: "t" });
    expect(() => resolveDatabaseTarget({ NGUNI_KUSH_DB_URL: "file:/tmp/x.sqlite" })).toThrow(/libsql/);
  });

  it("uses memory and file targets for local paths", () => {
    expect(resolveDatabaseTarget({ NGUNI_KUSH_DB_PATH: ":memory:" }).kind).toBe("memory");
    expect(resolveDatabaseTarget({ NGUNI_KUSH_DB_PATH: "demo.sqlite" }).kind).toBe("file");
    expect(resolveDatabaseTarget({}).kind).toBe("file");
  });
});
