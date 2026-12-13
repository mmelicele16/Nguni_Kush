import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { getServerPrincipal, getLocalSignInRedirect } from "@/features/identity/server/local-auth";
import { isLocalAuthAvailable } from "@/features/identity/server/local-auth";
import { getManagementDataSource } from "@/server/management";
import { StaffWorkspace, RoleWorkspace } from "@/features/identity/components/staff-workspace";
import { listAccessHistory, listRoles } from "@/features/identity/server/staff-service";
import { AccountDialogButton } from "@/components/account-dialog-button";
import { getSafeLocalAdministrationOverview } from "@/features/administration/server/local-administration";
import { LocalAdministrationTools } from "@/features/administration/components/local-administration-tools";

export const metadata = { title: "Local administration · Nguni_Kush" };
async function LocalAdministrationContent() {
  await connection();
  if (!isLocalAuthAvailable()) notFound();
  const principal = await getServerPrincipal();
  if (!principal) redirect(await getLocalSignInRedirect("/admin"));
  if (!principal.roleIds.includes("system-administrator")) notFound();
  const [branches, overview] = await Promise.all([
    getManagementDataSource().listBranches({ includeInactive: true }),
    Promise.resolve(getSafeLocalAdministrationOverview()),
  ]);
  const events = (await listAccessHistory()).slice(0, 100).map((event) => ({
    id: Number(event.id),
    action: String(event.action),
    actor: String(event.actor_name ?? "Local system"),
    subject: event.subject_name ? String(event.subject_name) : null,
    branch: event.branch_id ? String(event.branch_id) : null,
    occurredAt: String(event.occurred_at),
  }));
  return <main className="admin-console">
    <header className="admin-console__header"><div><p className="eyebrow">Restricted local administration</p><h1>Development access console</h1><p>Account, permission and local health tools for this machine. This console does not reveal secrets or grant access to business records.</p></div><div className="admin-console__actions"><Link className="button-secondary" href="/">Customer preview</Link><Link className="button-secondary" href="/workspace">Workspace selector</Link><AccountDialogButton mode="management" /></div></header>
    <nav aria-label="Administration sections"><a href="#local-accounts">Accounts</a><a href="#role-definitions">Roles &amp; grants</a><a href="#system-configuration">System configuration</a><a href="#development-dataset">Development dataset</a><a href="#administration-audit">Audit history</a></nav>
    <section id="local-accounts"><h2>Account administration</h2><p>Manage local accounts, account status, role assignments and branch access. Changes are server-authorized and audited.</p><StaffWorkspace mode="head-office" branches={branches.map(({ id, displayName }) => ({ id, displayName }))}/></section>
    <section id="role-definitions"><h2>Role assignments and permission grants</h2><p>Manage grants on provisional local roles. The one-time system-administrator role and its grants cannot be edited or assigned through this interface.</p><RoleWorkspace roles={await listRoles()}/></section>
    <LocalAdministrationTools overview={overview} events={events}/>
  </main>;
}
import { Suspense } from "react";

export default function LocalAdministrationPage() {
  return <Suspense fallback={<main className="admin-console" aria-busy="true"><p role="status">Loading local administration…</p></main>}><LocalAdministrationContent /></Suspense>;
}
