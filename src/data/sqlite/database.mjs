// Asynchronous SQLite access built on libSQL.
//
// The same code path serves a local file or in-memory database (development,
// tests, a single-container host) and a hosted libSQL/Turso database (Vercel).
// The method names mirror the synchronous node:sqlite API the application used
// before (prepare().get/all/run, exec) but every call returns a promise, and
// multi-statement atomic work goes through transaction(), which hands the
// callback its own transaction-scoped Database.
import { createClient } from "@libsql/client";
import { AsyncLocalStorage } from "node:async_hooks";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

/** @typedef {null | number | bigint | string | Uint8Array} SqlValue */
/** @typedef {Record<string, any>} Row */

// The transaction a piece of code is running inside, keyed by its root database.
// While a transaction() callback runs, every statement issued through the same
// database object (including from helper methods that never received the
// transaction) is routed through that transaction.
const scopes = new AsyncLocalStorage();
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const isPlainObject = (value) => value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype;

function normaliseArgs(params) {
  if (params.length === 1 && isPlainObject(params[0])) return params[0];
  return params.map((value) => (value === undefined ? null : typeof value === "boolean" ? (value ? 1 : 0) : value));
}

function toRow(columns, values) {
  /** @type {Row} */
  const row = {};
  for (let index = 0; index < columns.length; index += 1) {
    const value = values[index];
    row[columns[index]] = value instanceof ArrayBuffer ? Buffer.from(value) : value;
  }
  return row;
}

/** Resolves where the application database lives from the environment. */
export function resolveDatabaseTarget(environment = process.env) {
  const remoteUrl = environment.NGUNI_KUSH_DB_URL?.trim();
  if (remoteUrl) {
    if (!/^(libsql|https|wss):\/\//i.test(remoteUrl)) throw new Error("NGUNI_KUSH_DB_URL must be a libsql://, https:// or wss:// URL.");
    return { kind: "remote", url: remoteUrl, authToken: environment.NGUNI_KUSH_DB_AUTH_TOKEN || undefined, label: remoteUrl };
  }
  const configured = environment.NGUNI_KUSH_DB_PATH;
  const path = configured || resolve(/* turbopackIgnore: true */ process.cwd(), ".local", "nguni-kush-development.sqlite");
  if (path === ":memory:") return { kind: "memory", url: ":memory:", label: ":memory:" };
  const absolute = resolve(/* turbopackIgnore: true */ path);
  return { kind: "file", url: `file:${absolute.replaceAll("\\", "/")}`, path: absolute, label: absolute };
}

class Statement {
  #database;
  #sql;
  constructor(database, sql) {
    this.#database = database;
    this.#sql = sql;
  }

  /** @returns {Promise<Row | undefined>} */
  async get(...params) {
    const result = await this.#database._execute({ sql: this.#sql, args: normaliseArgs(params) });
    return result.rows.length ? toRow(result.columns, result.rows[0]) : undefined;
  }

  /** @returns {Promise<Row[]>} */
  async all(...params) {
    const result = await this.#database._execute({ sql: this.#sql, args: normaliseArgs(params) });
    return result.rows.map((values) => toRow(result.columns, values));
  }

  /** @returns {Promise<{ changes: number, lastInsertRowid: number }>} */
  async run(...params) {
    const result = await this.#database._execute({ sql: this.#sql, args: normaliseArgs(params) });
    return { changes: result.rowsAffected, lastInsertRowid: result.lastInsertRowid === undefined ? 0 : Number(result.lastInsertRowid) };
  }
}

export class Database {
  #target;
  #retryBusy;
  #inTransaction;
  #root;

  /**
   * @param {any} target a libSQL client, or an open libSQL transaction
   * @param {{ retryBusy?: boolean, inTransaction?: boolean, root?: Database }} [options]
   */
  constructor(target, { retryBusy = false, inTransaction = false, root } = {}) {
    this.#target = target;
    this.#retryBusy = retryBusy;
    this.#inTransaction = inTransaction;
    this.#root = root ?? this;
  }

  /** The transaction-scoped database to use instead of this one, if a transaction is active. */
  #scoped() {
    if (this.#inTransaction) return undefined;
    const scope = scopes.getStore();
    return scope && scope.root === this.#root ? scope.transaction : undefined;
  }

  /** @param {string} sql */
  prepare(sql) {
    return new Statement(this, sql);
  }

  /** Runs one or more statements with no bound parameters. @param {string} sql */
  async exec(sql) {
    const scoped = this.#scoped();
    if (scoped) return scoped.exec(sql);
    await this.#withRetry(() => this.#target.executeMultiple(sql));
  }

  /**
   * Runs the callback in a single write transaction. The callback receives a
   * transaction-scoped Database; it commits when the callback resolves and
   * rolls back when it throws. Nested calls join the open transaction.
   * @template T
   * @param {(transaction: Database) => Promise<T>} work
   * @returns {Promise<T>}
   */
  async transaction(work) {
    if (this.#inTransaction) return work(this);
    const scoped = this.#scoped();
    if (scoped) return work(scoped);
    const transaction = await this.#withRetry(() => this.#target.transaction("write"));
    try {
      const inner = new Database(transaction, { inTransaction: true, root: this.#root });
      const result = await scopes.run({ root: this.#root, transaction: inner }, () => work(inner));
      await transaction.commit();
      return result;
    } catch (error) {
      try { await transaction.rollback(); } catch { /* already closed */ }
      throw error;
    } finally {
      transaction.close();
    }
  }

  /**
   * Sends several statements in one round trip, atomically. Each entry is
   * [sql, ...parameters].
   * @param {Array<[string, ...any[]]>} statements
   */
  async batch(statements) {
    if (!statements.length) return;
    const scoped = this.#scoped();
    if (scoped) return scoped.batch(statements);
    const prepared = statements.map(([sql, ...params]) => ({ sql, args: normaliseArgs(params) }));
    if (this.#inTransaction) await this.#target.batch(prepared);
    else await this.#withRetry(() => this.#target.batch(prepared, "write"));
  }

  async close() {
    this.#target.close?.();
  }

  /** @internal */
  _execute(statement) {
    const scoped = this.#scoped();
    if (scoped) return scoped._execute(statement);
    return this.#withRetry(() => this.#target.execute(statement));
  }

  async #withRetry(operation) {
    if (!this.#retryBusy) return operation();
    // Local files give a competing writer no wait time, so wait here instead.
    const deadline = Date.now() + 5000;
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await operation();
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (!/SQLITE_BUSY|database is locked/i.test(message) || Date.now() > deadline) throw error;
        await sleep(Math.min(20 * (attempt + 1), 200));
      }
    }
  }
}

/**
 * Opens a database connection without running migrations or seeds.
 * @param {ReturnType<typeof resolveDatabaseTarget>} target
 */
export async function openDatabase(target = resolveDatabaseTarget()) {
  if (target.kind === "file") mkdirSync(dirname(target.path), { recursive: true });
  const client = createClient({ url: target.url, authToken: target.kind === "remote" ? target.authToken : undefined, intMode: "number" });
  const database = new Database(client, { retryBusy: target.kind === "file" });
  if (target.kind === "file") await database.exec("PRAGMA journal_mode = WAL;");
  await database.exec("PRAGMA foreign_keys = ON;");
  return database;
}

/** Opens a local SQLite file, or ":memory:", directly. Used by tests and scripts. */
export function openLocalDatabase(path = ":memory:") {
  return openDatabase(resolveDatabaseTarget({ NGUNI_KUSH_DB_PATH: path }));
}
