import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { IS_PROD, MOCK_AUTH_ALLOWED } from "../config";
import type { Session } from "../types";
import { statusToAccess, type AuthProvider, type AuthResult } from "./types";
import { hashPassword, hashToken, readDb, verifyPassword, withDb } from "./mock-db";

const COOKIE = "nk_mock_session";
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

const NOT_CONFIGURED: AuthResult = {
  ok: false,
  error: "Sign-in isn't configured on this environment.",
};

async function startSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("hex");
  withDb((db) => {
    db.sessions.push({ tokenHash: hashToken(token), userId, expiresAt: Date.now() + SESSION_MS });
  });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: IS_PROD,
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
}

export const mockAuth: AuthProvider = {
  async register(data) {
    if (!MOCK_AUTH_ALLOWED) return NOT_CONFIGURED;
    const email = data.email.toLowerCase();

    const created = withDb((db) => {
      if (db.users.some((u) => u.email === email)) return null;
      const { hash, salt } = hashPassword(data.password);
      const id = randomUUID();
      db.users.push({
        id,
        email,
        passwordHash: hash,
        salt,
        fullName: data.fullName,
        phone: data.phone,
        dateOfBirth: data.dateOfBirth,
        suburb: data.suburb,
        city: data.city,
        zone: data.zone,
        status: "pending_verification",
        agreementVersion: data.agreementVersion,
        agreementAcceptedAt: new Date().toISOString(),
        // Metadata only. The file bytes are deliberately discarded in mock mode.
        idDoc: { mime: data.idFile.mime, size: data.idFile.size, receivedAt: new Date().toISOString() },
        createdAt: new Date().toISOString(),
      });
      return id;
    });

    if (!created) {
      return { ok: false, field: "email", error: "An account with that email already exists. Try signing in." };
    }
    await startSession(created);
    return { ok: true, next: "/account?welcome=1" };
  },

  async signIn(email, password) {
    if (!MOCK_AUTH_ALLOWED) return NOT_CONFIGURED;
    const user = readDb().users.find((u) => u.email === email.trim().toLowerCase());
    if (!verifyPassword(password, user) || !user) {
      return { ok: false, error: "Incorrect email or password." };
    }
    await startSession(user.id);
    return { ok: true, next: user.status === "active_member" ? "/menu" : "/account" };
  },

  async signOut() {
    const jar = await cookies();
    const token = jar.get(COOKIE)?.value;
    if (token && MOCK_AUTH_ALLOWED) {
      const h = hashToken(token);
      withDb((db) => {
        db.sessions = db.sessions.filter((s) => s.tokenHash !== h);
      });
    }
    jar.delete(COOKIE);
  },

  async getSession(): Promise<Session> {
    if (!MOCK_AUTH_ALLOWED) return { access: "guest" };
    const jar = await cookies();
    const token = jar.get(COOKIE)?.value;
    if (!token) return { access: "guest" };

    const db = readDb();
    const h = hashToken(token);
    const sess = db.sessions.find((s) => s.tokenHash === h && s.expiresAt > Date.now());
    const user = sess && db.users.find((u) => u.id === sess.userId);
    if (!user) return { access: "guest" };

    return {
      access: statusToAccess(user.status),
      status: user.status,
      displayName: user.fullName.split(" ")[0],
      deliveryCity: user.city,
      deliverySuburb: user.suburb,
    };
  },
};

/** DEV ONLY: flip the signed-in mock user to active_member so the member view can be previewed. */
export async function mockDevApproveSelf(): Promise<boolean> {
  if (!MOCK_AUTH_ALLOWED) return false;
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return false;
  const h = hashToken(token);
  return withDb((db) => {
    const sess = db.sessions.find((s) => s.tokenHash === h && s.expiresAt > Date.now());
    const user = sess && db.users.find((u) => u.id === sess.userId);
    if (!user) return false;
    user.status = "active_member";
    return true;
  });
}
