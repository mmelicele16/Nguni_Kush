import { isClientDemoRuntime, isLocalRuntimeEnabled } from "@/server/runtime-mode";
import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import type { LocalPrincipal, PermissionId } from "../domain/permissions";
import { can, hasHeadOfficeScope } from "../domain/permissions";

function derivePassword(password: string, salt: Uint8Array, options: typeof SCRYPT_OPTIONS): Promise<Buffer> {
  return new Promise((resolve, reject) => scryptCallback(password, salt, 64, options, (error, result) => error ? reject(error) : resolve(result as Buffer)));
}
const SESSION_COOKIE = "nguni_dev_session";
const CSRF_COOKIE = "nguni_dev_csrf";
const SESSION_SECONDS = 8 * 60 * 60;
const SCRYPT_OPTIONS: { N: number; r: number; p: number; maxmem: number } = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const THROTTLE_WINDOW_MS = 15 * 60_000;
const THROTTLE_MAX_FAILURES = 8;

type IdentityRow = { id: string; staff_id: string | null; username: string; status: string; staff_status?: string | null; display_name: string };
type SessionRow = { id: string; identity_id: string; csrf_hash: string; expires_at: string; username: string; status: string; staff_status: string | null; staff_id: string | null; display_name: string };

function digest(value: string): string { return createHash("sha256").update(value).digest("hex"); }
function constantEqual(left: string, right: string): boolean {
  const a = Buffer.from(left); const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
async function appendAudit(action: string, actorId: string | null, subjectId: string | null, staffId: string | null, branchId: string | null = null, details: Record<string, unknown> = {}): Promise<void> {
  await getDevelopmentDatabase().prepare("INSERT INTO access_audit_events(actor_identity_id,subject_identity_id,staff_id,branch_id,action,occurred_at,details_json) VALUES(?,?,?,?,?,?,?)")
        .run(actorId, subjectId, staffId, branchId, action, new Date().toISOString(), JSON.stringify(details));
}
function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) { const [key, ...rest] = part.trim().split("="); if (key === name) return decodeURIComponent(rest.join("=")); }
  return null;
}
async function sessionQuery(token: string) {
  return await getDevelopmentDatabase().prepare(`SELECT s.id,s.identity_id,s.csrf_hash,s.expires_at,i.username,i.status,i.staff_id,st.status AS staff_status,COALESCE(NULLIF(i.display_name,''),st.display_name,i.username) AS display_name FROM local_sessions s JOIN local_identities i ON i.id=s.identity_id LEFT JOIN staff_members st ON st.id=i.staff_id WHERE s.token_hash=?`).get(digest(token)) as SessionRow | undefined;
}
async function principalFor(identityId: string, username: string, displayName: string, staffId: string | null): Promise<LocalPrincipal> {
  const db = getDevelopmentDatabase();
  const roles = await db.prepare("SELECT role_id FROM identity_role_assignments WHERE identity_id=?").all(identityId) as Array<{role_id:string}>;
  const permissions = await db.prepare("SELECT DISTINCT rp.permission_id FROM identity_role_assignments a JOIN role_permissions rp ON rp.role_id=a.role_id WHERE a.identity_id=?").all(identityId) as Array<{permission_id:string}>;
  const branches = staffId ? await db.prepare("SELECT branch_id FROM branch_memberships WHERE staff_id=? AND revoked_at IS NULL").all(staffId) as Array<{branch_id:string}> : [];
  return { identityId, username, displayName, staffId, roleIds: roles.map((row) => row.role_id), branchIds: branches.map((row) => row.branch_id), permissions: permissions.map((row) => row.permission_id as PermissionId) };
}

export async function getDefaultWorkspacePath(identityId: string): Promise<string> {
  const db = getDevelopmentDatabase();
  const identity = await db.prepare("SELECT staff_id FROM local_identities WHERE id=? AND status='active'").get(identityId) as { staff_id: string | null } | undefined;
  if (!identity) return "/sign-in?access=not-assigned";
  const roleIds = (await db.prepare("SELECT role_id FROM identity_role_assignments WHERE identity_id=?").all(identityId) as Array<{ role_id: string }>).map((row) => row.role_id);
  if (roleIds.includes("customer-preview")) return "/";
  if (roleIds.includes("system-administrator")) return "/admin";
  const hasOffice = roleIds.some((roleId) => ["head-office-administrator", "head-office-reviewer", "read-only-auditor"].includes(roleId));
  const memberships = identity.staff_id ? await db.prepare("SELECT branch_id FROM branch_memberships WHERE staff_id=? AND revoked_at IS NULL ORDER BY branch_id").all(identity.staff_id) as Array<{branch_id:string}> : [];
  if ((hasOffice && memberships.length > 0) || memberships.length > 1) return "/workspace";
  if (hasOffice) return "/head-office";
  if (memberships[0]) return `/branch?branchId=${encodeURIComponent(memberships[0].branch_id)}`;
  return "/sign-in?access=not-assigned";
}

export async function getAvailableWorkspacePaths(principal: LocalPrincipal): Promise<Array<{ label: string; href: string }>> {
  const paths: Array<{ label: string; href: string }> = [{ label: "Customer preview", href: "/" }];
  if (hasHeadOfficeScope(principal)) paths.push({ label: "Head-office console", href: "/head-office" });
  for (const branchId of principal.branchIds) {
    const branch = await getDevelopmentDatabase().prepare("SELECT display_name FROM branches WHERE id=?").get(branchId) as {display_name:string}|undefined;
    paths.push({ label: `Branch workspace · ${branch?.display_name ?? "Assigned branch"}`, href: `/branch?branchId=${encodeURIComponent(branchId)}` });
  }
  if (principal.roleIds.includes("system-administrator")) paths.push({ label: "Local administration", href: "/admin" });
  return paths;
}

export async function getLocalAccountProfile(principal: LocalPrincipal) {
  return { username: principal.username, displayName: principal.displayName, roleIds: principal.roleIds, branchIds: principal.branchIds, workspaces: await getAvailableWorkspacePaths(principal) };
}

export async function getRequestPrincipal(request: Request): Promise<LocalPrincipal | null> {
  const token = readCookie(request.headers.get("cookie"), SESSION_COOKIE);
  if (!token || token.length !== 64) return null;
  const session = await sessionQuery(token);
  if (!session || session.status !== "active" || (session.staff_id !== null && session.staff_status !== "active") || Date.parse(session.expires_at) <= Date.now()) return null;
  return await principalFor(session.identity_id, session.username, session.display_name, session.staff_id);
}

export async function getLocalActorLabel(request: Request): Promise<string> {
  const principal = await getRequestPrincipal(request);
  return principal ? `${principal.displayName} (${principal.username})` : "Local development user (not authenticated)";
}

export async function getServerPrincipal(): Promise<LocalPrincipal | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length !== 64) return null;
  const session = await sessionQuery(token);
  if (!session || session.status !== "active" || (session.staff_id !== null && session.staff_status !== "active") || Date.parse(session.expires_at) <= Date.now()) return null;
  return await principalFor(session.identity_id, session.username, session.display_name, session.staff_id);
}

export async function getLocalSignInRedirect(returnTo: string): Promise<string> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const expired = Boolean(token && token.length === 64 && await (async () => {
          const session = await sessionQuery(token);
          return !session || session.status !== "active" || (session.staff_id !== null && session.staff_status !== "active") || Date.parse(session.expires_at) <= Date.now();
        })());
  const params = new URLSearchParams();
  params.set("returnTo", returnTo);
  if (expired) params.set("session", "expired");
  return `/sign-in?${params.toString()}`;
}

export async function authenticate(username: string, password: string, remoteKey: string): Promise<{ identity: IdentityRow; session: { token: string; csrf: string } } | null> {
  const now = Date.now();
  const throttleRow = await getDevelopmentDatabase().prepare("SELECT failures,window_started_at,locked_until FROM login_throttle WHERE throttle_key=?").get(remoteKey) as { failures: number; window_started_at: number; locked_until: number } | undefined;
  const attempts = { count: throttleRow?.failures ?? 0, windowStart: throttleRow?.window_started_at ?? now, lockedUntil: throttleRow?.locked_until ?? 0 };
  if (attempts.lockedUntil > now) return null;
  if (now - attempts.windowStart > THROTTLE_WINDOW_MS) { attempts.count = 0; attempts.windowStart = now; }
  const row = await getDevelopmentDatabase().prepare(`SELECT i.id,i.staff_id,i.username,i.password_hash,i.password_salt,i.password_parameters,i.status,st.status AS staff_status,COALESCE(NULLIF(i.display_name,''),st.display_name,i.username) AS display_name FROM local_identities i LEFT JOIN staff_members st ON st.id=i.staff_id WHERE i.username=? COLLATE NOCASE`).get(username) as (IdentityRow & { password_hash: string; password_salt: string; password_parameters: string }) | undefined;
  let valid = false;
  if (row) {
    const params = JSON.parse(row.password_parameters) as { N: number; r: number; p: number };
    const candidate = await derivePassword(password, Buffer.from(row.password_salt, "hex"), { ...params, maxmem: SCRYPT_OPTIONS.maxmem });
    valid = row.status === "active" && (row.staff_id === null || row.staff_status === "active") && constantEqual(candidate.toString("hex"), row.password_hash);
  } else {
    await derivePassword(password, Buffer.alloc(16), SCRYPT_OPTIONS); // comparable work for unknown usernames
  }
  if (!valid || !row) {
    attempts.count += 1; if (attempts.count >= THROTTLE_MAX_FAILURES) attempts.lockedUntil = now + THROTTLE_WINDOW_MS;
    await getDevelopmentDatabase().prepare("INSERT INTO login_throttle(throttle_key,failures,window_started_at,locked_until) VALUES(?,?,?,?) ON CONFLICT(throttle_key) DO UPDATE SET failures=excluded.failures,window_started_at=excluded.window_started_at,locked_until=excluded.locked_until").run(remoteKey, attempts.count, attempts.windowStart, attempts.lockedUntil);
    // Expired rows hold nothing worth keeping; trim them opportunistically.
    await getDevelopmentDatabase().prepare("DELETE FROM login_throttle WHERE locked_until<? AND window_started_at<?").run(now, now - THROTTLE_WINDOW_MS);
    await appendAudit("authentication.rejected", null, row?.id ?? null, row?.staff_id ?? null);
    return null;
  }
  if (throttleRow) await getDevelopmentDatabase().prepare("DELETE FROM login_throttle WHERE throttle_key=?").run(remoteKey);
  const db = getDevelopmentDatabase(); const token = randomBytes(32).toString("hex"); const csrf = randomBytes(32).toString("hex");
  const id = randomUUID(); const timestamp = new Date().toISOString(); const expiresAt = new Date(now + SESSION_SECONDS * 1000).toISOString();
  await db.prepare("INSERT INTO local_sessions(id,identity_id,token_hash,csrf_hash,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?,?,?)")
        .run(id, row.id, digest(token), digest(csrf), timestamp, expiresAt, timestamp);
  await appendAudit("authentication.succeeded", row.id, row.id, row.staff_id);
  return { identity: row, session: { token, csrf } };
}

export async function bootstrapLocalAdministrator(input: { username: string; displayName: string; password: string }): Promise<boolean> {
  const db = getDevelopmentDatabase();
  if ((await db.prepare("SELECT COUNT(*) AS count FROM local_identities").get() as { count: number }).count > 0) return false;
  if (!/^[a-zA-Z0-9._%+-]{1,48}@[a-zA-Z0-9.-]{1,180}\.[A-Za-z]{2,24}$/.test(input.username) && !/^[a-zA-Z0-9._-]{3,64}$/.test(input.username)) throw new Error("Enter a valid username or email address.");
  if (input.displayName.trim().length < 2 || input.displayName.length > 120 || input.password.length < 14 || input.password.length > 256) throw new Error("Enter a valid display name and password of at least 14 characters.");
  const salt = randomBytes(16); const hash = await derivePassword(input.password, salt, SCRYPT_OPTIONS); const id = randomUUID(); const now = new Date().toISOString();
  return await db.transaction(async () => {
    if ((await db.prepare("SELECT COUNT(*) AS count FROM local_identities").get() as { count: number }).count > 0) {  return false; }
    await db.prepare("INSERT INTO local_identities(id,staff_id,username,display_name,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES(?,NULL,?,?,?,?,?,'active',?,?)")
                .run(id, input.username, input.displayName.trim(), hash.toString("hex"), salt.toString("hex"), JSON.stringify(SCRYPT_OPTIONS), now, now);
    await db.prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES(?,?,?)").run(id, "system-administrator", now);
    await db.prepare("INSERT INTO access_audit_events(actor_identity_id,subject_identity_id,action,occurred_at,details_json) VALUES(?,?,?,?,?)").run(id, id, "identity.bootstrap_created", now, JSON.stringify({ roleId: "system-administrator" }));

    return true;
    });
}

export async function isBootstrapAvailable(): Promise<boolean> {
  return process.env.NODE_ENV === "development" && isLocalAuthAvailable() && ((await getDevelopmentDatabase().prepare("SELECT COUNT(*) AS count FROM local_identities").get() as { count: number }).count === 0);
}
export function isLocalAuthAvailable(): boolean { return isLocalRuntimeEnabled(); }
export async function isAuthenticatedAndAllowed(request: Request, permission: PermissionId, branchId?: string | null, requireBranchScope = true): Promise<{ principal?: LocalPrincipal; response?: Response }> {
  return await getRequestPrincipal(request).then((principal) => {
      if (!principal) return { response: Response.json({ message: "Sign in is required." }, { status: 401, headers: { "Cache-Control": "no-store" } }) };
      if (!can(principal, permission)) return { response: Response.json({ message: "You do not have permission for this action." }, { status: 403, headers: { "Cache-Control": "no-store" } }) };
      if (branchId && !hasHeadOfficeScope(principal) && !principal.branchIds.includes(branchId)) return { response: Response.json({ message: "This branch is outside your assigned access." }, { status: 403, headers: { "Cache-Control": "no-store" } }) };
      if (requireBranchScope && !branchId && ["branch.read", "branch.manage", "staff.read", "staff.manage", "content.read", "content.manage", "media.read", "media.manage", "media.review", "visual-studio.use", "activity.read"].includes(permission) && !hasHeadOfficeScope(principal)) return { response: Response.json({ message: "An explicit branch scope is required." }, { status: 403, headers: { "Cache-Control": "no-store" } }) };
      return { principal };
    });
}

export async function validateCsrf(request: Request): Promise<boolean> {
  if (!isSameOriginRequest(request)) return false;
  const csrf = readCookie(request.headers.get("cookie"), CSRF_COOKIE); const header = request.headers.get("x-csrf-token");
  const token = readCookie(request.headers.get("cookie"), SESSION_COOKIE); if (!csrf || !header || !token || !constantEqual(csrf, header)) return false;
  const session = await sessionQuery(token); return !!session && constantEqual(digest(csrf), session.csrf_hash);
}

/**
 * The protocol the browser used. Behind the hosted client demo's TLS-terminating
 * proxy the app only sees plain HTTP, so there (and only there) the first
 * X-Forwarded-Proto value is honoured. Local development ignores forwarded headers.
 */
export function requestProtocol(request: Request): "http" | "https" {
  const direct = new URL(request.url).protocol === "https:" ? "https" : "http";
  if (!isClientDemoRuntime()) return direct;
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0].trim().toLowerCase();
  return forwarded === "https" || forwarded === "http" ? forwarded : direct;
}

export function isSameOriginRequest(request: Request): boolean {
  const origin=request.headers.get("origin"); if(!origin)return false;
  const target=new URL(request.url); const host=request.headers.get("host");
  if (origin===target.origin || (!!host && origin===`${target.protocol}//${host}`)) return true;
  if (!isClientDemoRuntime()) return false;
  const forwardedHost=request.headers.get("x-forwarded-host")?.split(",")[0].trim() || host;
  return !!forwardedHost && origin===`${requestProtocol(request)}://${forwardedHost}`;
}

export const localAuthCookies = { session: SESSION_COOKIE, csrf: CSRF_COOKIE, maxAge: SESSION_SECONDS };
export async function invalidateSession(request: Request): Promise<void> {
  const token = readCookie(request.headers.get("cookie"), SESSION_COOKIE); if (!token) return;
  const session = await sessionQuery(token); if (!session) return;
  await getDevelopmentDatabase().prepare("DELETE FROM local_sessions WHERE id=?").run(session.id);
  await appendAudit("authentication.signed_out", session.identity_id, session.identity_id, session.staff_id);
}
