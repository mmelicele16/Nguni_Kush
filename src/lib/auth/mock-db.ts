import "server-only";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { MembershipStatus } from "../types";

/**
 * DEV-ONLY file-backed store for the mock auth provider.
 * Lives in `.data/` (gitignored). Never used when NODE_ENV=production.
 *
 * Privacy: the ID document itself is NOT written anywhere in mock mode —
 * only its type, size and receipt time — so no real ID ever lands on disk.
 */

export interface MockUser {
  id: string;
  email: string;
  passwordHash: string; // scrypt, hex
  salt: string; // hex
  fullName: string;
  phone: string;
  dateOfBirth: string;
  suburb: string;
  city: string;
  zone: string;
  status: MembershipStatus;
  agreementVersion: string;
  agreementAcceptedAt: string;
  idDoc: { mime: string; size: number; receivedAt: string };
  createdAt: string;
}

interface MockSession {
  tokenHash: string;
  userId: string;
  expiresAt: number;
}

interface Db {
  users: MockUser[];
  sessions: MockSession[];
}

const FILE = path.join(process.cwd(), ".data", "mock-db.json");

function read(): Db {
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, "utf8")) as Partial<Db>;
    return { users: parsed.users ?? [], sessions: parsed.sessions ?? [] };
  } catch {
    return { users: [], sessions: [] };
  }
}

function write(db: Db): void {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}

/** Run a read-modify-write against the store. */
export function withDb<T>(fn: (db: Db) => T): T {
  const db = read();
  db.sessions = db.sessions.filter((s) => s.expiresAt > Date.now());
  const result = fn(db);
  write(db);
  return result;
}

export function readDb(): Db {
  return read();
}

export function hashPassword(password: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex ?? randomBytes(16).toString("hex");
  const hash = scryptSync(password, Buffer.from(salt, "hex"), 64).toString("hex");
  return { hash, salt };
}

export function verifyPassword(password: string, user: MockUser | undefined): boolean {
  // Always do the scrypt work so unknown emails take as long as wrong passwords.
  const { hash } = hashPassword(password, user?.salt);
  if (!user) return false;
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(user.passwordHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
