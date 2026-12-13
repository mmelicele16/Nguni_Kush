/* eslint-disable @typescript-eslint/no-explicit-any -- rows are shaped by SQL text and cast at each call site, as with the node:sqlite types this replaces */
export type SqlValue = null | number | bigint | string | Uint8Array;
export type SqlRow = Record<string, any>;
export interface RunResult { changes: number; lastInsertRowid: number }
export interface Statement {
  get(...params: any[]): Promise<SqlRow | undefined>;
  all(...params: any[]): Promise<SqlRow[]>;
  run(...params: any[]): Promise<RunResult>;
}
export interface Database {
  prepare(sql: string): Statement;
  exec(sql: string): Promise<void>;
  /** Runs several [sql, ...parameters] statements atomically in one round trip. */
  batch(statements: Array<[string, ...any[]]>): Promise<void>;
  /** Runs the work in one write transaction: commits on resolve, rolls back on throw. */
  transaction<T>(work: (transaction: Database) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
export interface DatabaseTarget { kind: "remote" | "file" | "memory"; url: string; label: string; path?: string; authToken?: string }
export function resolveDatabaseTarget(environment?: Record<string, string | undefined>): DatabaseTarget;
export function openDatabase(target?: DatabaseTarget): Promise<Database>;
export function openLocalDatabase(path?: string): Promise<Database>;
export const Database: { new (target: unknown, options?: { retryBusy?: boolean; inTransaction?: boolean }): Database };
