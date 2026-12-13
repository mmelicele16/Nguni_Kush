import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { assignBranches, assignRoles, createStaff, getStaff, provisionAccount, updateStaff } from "./staff-service";
import { authenticate, bootstrapLocalAdministrator, getDefaultWorkspacePath, getRequestPrincipal, invalidateSession, isAuthenticatedAndAllowed, localAuthCookies, validateCsrf } from "./local-auth";
import { authorizeManagementApi, authorizeStaffApi } from "./management-guard";
import { hasHeadOfficeScope } from "../domain/permissions";
import { PATCH as updateLocalAccount } from "@/app/api/dev/access/staff/[staffId]/account/route";
import { PUT as updateStaffRecord } from "@/app/api/dev/access/staff/[staffId]/route";

const password = randomBytes(32).toString("base64url");
let admin: Awaited<ReturnType<typeof authenticate>>;
let adminPrincipal: NonNullable<Awaited<ReturnType<typeof getRequestPrincipal>>>;
const db = () => getDevelopmentDatabase();
function requestFor(token: string, csrf = "") { return new Request("http://localhost:3000/api/dev/access/staff", { headers: { cookie: `${localAuthCookies.session}=${token}; ${localAuthCookies.csrf}=${csrf}` } }); }

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "development");
  process.env.NGUNI_KUSH_DB_PATH = ":memory:";
  await expect(bootstrapLocalAdministrator({ username: "weak", displayName: "Weak Admin", password: "short" })).rejects.toThrow(/14 characters/);
  expect(await bootstrapLocalAdministrator({ username: "test-admin", displayName: "Test Administrator", password })).toBe(true);
  admin = await authenticate("test-admin", password, "test-admin");
  expect(admin).not.toBeNull();
  adminPrincipal = (await getRequestPrincipal(requestFor(admin!.session.token, admin!.session.csrf)))!;
  expect(adminPrincipal.displayName).toBe("Test Administrator");
  expect(await getDefaultWorkspacePath(admin!.identity.id)).toBe("/admin");
  expect(hasHeadOfficeScope(adminPrincipal)).toBe(false);
  expect(adminPrincipal.permissions).toEqual(expect.arrayContaining(["staff.read","staff.manage","roles.read","roles.manage"]));
  expect(adminPrincipal.permissions).not.toContain("organization.read");
});

afterAll(async () => {
  await db().close();
  delete process.env.NGUNI_KUSH_DB_PATH;
  vi.unstubAllEnvs();
});

describe("local development identity and authorization", () => {
  it("one-time bootstrap rejects weak credentials and cannot be repeated", async () => {
    expect(await bootstrapLocalAdministrator({ username: "second", displayName: "Second Admin", password })).toBe(false);
  });

  it("keeps local access endpoints unavailable outside development mode", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const request = new Request("https://example.invalid/api/dev/access/staff");
    const result = await authorizeStaffApi(request,"staff.read");
    expect(result.response?.status).toBe(404);
    vi.stubEnv("NODE_ENV", "development");
  });

  it("verifies passwords, rejects invalid or disabled identities, and never stores plaintext", async () => {
    expect(await authenticate("test-admin", "incorrect-password", "test-admin")).toBeNull();
    const identity = await db().prepare("SELECT id,password_hash FROM local_identities WHERE username='test-admin'").get() as {id:string;password_hash:string};
    expect(identity.password_hash).not.toContain(password);
    await db().prepare("UPDATE local_identities SET status='disabled' WHERE id=?").run(identity.id);
    expect(await authenticate("test-admin", password, "test-admin")).toBeNull();
    await db().prepare("UPDATE local_identities SET status='active' WHERE id=?").run(identity.id);
  });

  it("locks sign-in after repeated failures, keeps the lock in the database, and clears it on success", async () => {
    const key = "local:throttle-subject";
    for (let attempt = 0; attempt < 8; attempt += 1) expect(await authenticate("test-admin", "wrong-password-attempt", key)).toBeNull();
    // Locked: even the correct password is refused until the lock expires.
    expect(await authenticate("test-admin", password, key)).toBeNull();
    const row = await db().prepare("SELECT failures,locked_until FROM login_throttle WHERE throttle_key=?").get(key) as { failures: number; locked_until: number };
    expect(row.failures).toBe(8);
    expect(row.locked_until).toBeGreaterThan(Date.now());
    // Expired lock: the correct password works and the counter is removed.
    await db().prepare("UPDATE login_throttle SET locked_until=?,window_started_at=? WHERE throttle_key=?").run(Date.now() - 1, Date.now() - 1000, key);
    expect(await authenticate("test-admin", password, key)).not.toBeNull();
    expect(await db().prepare("SELECT 1 FROM login_throttle WHERE throttle_key=?").get(key)).toBeUndefined();
  });

  it("checks same-origin CSRF state and revokes a session at sign out", async () => {
    const token = admin!.session.token; const csrf = admin!.session.csrf;
    const request = new Request("http://localhost:3000/api/dev/access/staff", { method: "POST", headers: { origin: "http://localhost:3000", cookie: `${localAuthCookies.session}=${token}; ${localAuthCookies.csrf}=${csrf}`, "x-csrf-token": csrf } });
    expect(await validateCsrf(request)).toBe(true);
    const badOrigin = new Request(request.url, { method: "POST", headers: { origin: "http://evil.example", cookie: `${localAuthCookies.session}=${token}; ${localAuthCookies.csrf}=${csrf}`, "x-csrf-token": csrf } });
    expect(await validateCsrf(badOrigin)).toBe(false);
    await invalidateSession(request);
    expect(await getRequestPrincipal(requestFor(token, csrf))).toBeNull();
    admin = await authenticate("test-admin", password, "test-admin");
  });

  // This case provisions several accounts and performs repeated scrypt hashes.
  it("isolates a branch manager to assigned branches and prevents cross-branch staff writes", async () => {
    const staff = await createStaff({ staffIdentifier: "DEV-MGR-01", displayName: "Test Branch Manager", email: "", phone: "", jobTitle: "Manager", status: "active" }, adminPrincipal);
    await provisionAccount(staff.id, "branch-manager-test", password, adminPrincipal);
    await assignBranches(staff.id, ["development-branch-01"], adminPrincipal);
    await assignRoles(staff.id, ["branch-manager"], adminPrincipal);
    const accessChanges = (await db().prepare("SELECT action FROM access_audit_events WHERE staff_id=? ORDER BY id").all(staff.id) as Array<{ action: string }>).map((event) => event.action);
    expect(accessChanges).toContain("staff.branches_updated");
    expect(accessChanges).toContain("access.roles_updated");
    const session = await authenticate("branch-manager-test", password, "branch-manager-test");
    const request = requestFor(session!.session.token, session!.session.csrf);
    expect(session!.identity.display_name).toBe(staff.displayName);
    expect((await getRequestPrincipal(request))?.displayName).toBe(staff.displayName);
    const allowed = await isAuthenticatedAndAllowed(request, "branch.read", "development-branch-01");
    const denied = await isAuthenticatedAndAllowed(request, "branch.read", "development-branch-02");
    const unscoped = await isAuthenticatedAndAllowed(request, "branch.read");
    const allowedStaffApi = await authorizeStaffApi(request,"staff.read","development-branch-01");
    const deniedStaffApi = await authorizeStaffApi(request,"staff.read","development-branch-02");
    const protectedBranchRequest = new Request("http://localhost:3000/api/dev/management/branches/development-branch-02",{headers:{cookie:`${localAuthCookies.session}=${session!.session.token}; ${localAuthCookies.csrf}=${session!.session.csrf}`}});
    const protectedBranchResponse = await authorizeManagementApi(protectedBranchRequest);
    expect(allowed.principal?.username).toBe("branch-manager-test");
    expect(allowedStaffApi.principal?.username).toBe("branch-manager-test");
    expect(denied.response?.status).toBe(403);
    expect(unscoped.response?.status).toBe(403);
    expect(deniedStaffApi.response?.status).toBe(403);
    expect(protectedBranchResponse?.status).toBe(403);
    const secondStaff = await createStaff({staffIdentifier:"DEV-OTHER-01",displayName:"Other local staff",email:"",phone:"",jobTitle:"Operator",status:"active"},adminPrincipal);
    await expect((async ()=>await assignRoles(secondStaff.id,["head-office-administrator"],allowed.principal!))()).rejects.toThrow(/explicitly authorized administrator/);
    const auditor = await createStaff({staffIdentifier:"DEV-AUD-01",displayName:"Local auditor",email:"",phone:"",jobTitle:"Auditor",status:"active"},adminPrincipal);
    await provisionAccount(auditor.id,"read-only-auditor-test",password,adminPrincipal);
    await assignBranches(auditor.id,["development-branch-01"],adminPrincipal);
    await assignRoles(auditor.id,["read-only-auditor"],adminPrincipal);
    const auditorSession = await authenticate("read-only-auditor-test",password,"read-only-auditor-test");
    const auditorAccess = await authorizeStaffApi(requestFor(auditorSession!.session.token,auditorSession!.session.csrf),"staff.manage","development-branch-01",secondStaff.id);
    expect(auditorAccess.response?.status).toBe(403);
    const inactive = await updateStaff(staff.id,{staffIdentifier:staff.staffIdentifier,displayName:staff.displayName,email:staff.email,phone:staff.phone,jobTitle:staff.jobTitle,status:"inactive"},adminPrincipal);
    expect(inactive?.status).toBe("inactive");
    expect(await getRequestPrincipal(request)).toBeNull();
    const audit = await db().prepare("SELECT details_json FROM access_audit_events ORDER BY id DESC LIMIT 1").get() as {details_json:string};
    expect(audit.details_json).not.toContain(password);
    expect(audit.details_json).not.toContain(session!.session.token);
  }, 15_000);

  // Account creation, multiple sign-ins, and a post-disable sign-in are covered here.
  it("revokes every active session when an account is disabled through the management API", async () => {
    const staff = await createStaff({ staffIdentifier: "DEV-DISABLE-01", displayName: "Account revocation test", email: "", phone: "", jobTitle: "Operator", status: "active" }, adminPrincipal);
    const username = "account-revoke-test";
    await provisionAccount(staff.id, username, password, adminPrincipal);
    await assignBranches(staff.id, ["development-branch-01"], adminPrincipal);
    await assignRoles(staff.id, ["branch-manager"], adminPrincipal);
    const firstSession = await authenticate(username, password, "account-revoke-test-a");
    const secondSession = await authenticate(username, password, "account-revoke-test-b");
    expect(firstSession).not.toBeNull();
    expect(secondSession).not.toBeNull();
    expect(await getDefaultWorkspacePath(firstSession!.identity.id)).toBe("/branch?branchId=development-branch-01");

    const request = new Request(`http://localhost:3000/api/dev/access/staff/${staff.id}/account`, {
      method: "PATCH",
      headers: {
        origin: "http://localhost:3000",
        cookie: `${localAuthCookies.session}=${admin!.session.token}; ${localAuthCookies.csrf}=${admin!.session.csrf}`,
        "x-csrf-token": admin!.session.csrf,
        "content-type": "application/json",
      },
      body: JSON.stringify({ status: "disabled" }),
    });
    const response = await updateLocalAccount(request, { params: Promise.resolve({ staffId: staff.id }) });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ accountStatus: "disabled" });
    expect(await getRequestPrincipal(requestFor(firstSession!.session.token, firstSession!.session.csrf))).toBeNull();
    expect(await getRequestPrincipal(requestFor(secondSession!.session.token, secondSession!.session.csrf))).toBeNull();
    expect((await db().prepare("SELECT status FROM local_identities WHERE username=?").get(username) as { status: string }).status).toBe("disabled");
    expect((await db().prepare("SELECT COUNT(*) AS count FROM local_sessions WHERE identity_id=?").get(firstSession!.identity.id) as { count: number }).count).toBe(0);
    expect((await db().prepare("SELECT action FROM access_audit_events WHERE staff_id=? ORDER BY id DESC LIMIT 1").get(staff.id) as { action: string }).action).toBe("identity.account_disabled");
    expect(await authenticate(username, password, "account-revoke-test-after-disable")).toBeNull();
  }, 15_000);

  it("rejects malformed staff updates without changing the record or writing an audit event", async () => {
    const staff = await createStaff({ staffIdentifier: "DEV-VALIDATION-01", displayName: "Validation fixture", email: "", phone: "", jobTitle: "Operator", status: "active" }, adminPrincipal);
    const before = await getStaff(staff.id);
    const eventsBefore = (await db().prepare("SELECT COUNT(*) AS count FROM access_audit_events WHERE staff_id=?").get(staff.id) as { count: number }).count;
    const request = new Request(`http://localhost:3000/api/dev/access/staff/${staff.id}`, {
      method: "PUT",
      headers: {
        origin: "http://localhost:3000",
        cookie: `${localAuthCookies.session}=${admin!.session.token}; ${localAuthCookies.csrf}=${admin!.session.csrf}`,
        "x-csrf-token": admin!.session.csrf,
        "content-type": "application/json",
      },
      body: JSON.stringify({ staffIdentifier: staff.staffIdentifier, displayName: "Must not save", email: "", phone: [], jobTitle: "Operator", status: "active" }),
    });
    const response = await updateStaffRecord(request, { params: Promise.resolve({ staffId: staff.id }) });

    expect(response.status).toBe(400);
    expect(await getStaff(staff.id)).toEqual(before);
    expect((await db().prepare("SELECT COUNT(*) AS count FROM access_audit_events WHERE staff_id=?").get(staff.id) as { count: number }).count).toBe(eventsBefore);
  });
});
