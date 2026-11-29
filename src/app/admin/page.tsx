import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { getServerPrincipal, getLocalSignInRedirect } from "@/features/identity/server/local-auth";
import { getManagementDataSource } from "@/server/management";
import { StaffWorkspace, RoleWorkspace } from "@/features/identity/components/staff-workspace";
import { listRoles } from "@/features/identity/server/staff-service";

export const metadata = { title: "Local administration · Nguni_Kush" };
async function LocalAdministrationContent() {
  await connection();
  const principal = await getServerPrincipal();
  if (!principal) redirect(await getLocalSignInRedirect("/admin"));
  if (!principal.roleIds.includes("system-administrator")) notFound();
  const branches = (await getManagementDataSource().listBranches({includeInactive:true})).map(({id,displayName})=>({id,displayName}));
  return <main className="admin-console"><header><p className="eyebrow">Restricted local administration</p><h1>Development access console</h1><p>Account and permission tools for this local machine. This page does not reveal secrets or grant access to business records.</p></header><nav aria-label="Administration sections"><Link href="/head-office/audit">Audit history</Link><Link href="/head-office/access">Roles and permissions</Link><Link href="/workspace">Workspace selector</Link></nav><section><h2>Local accounts</h2><p>Manage existing synthetic development identities. Account changes are audited and self-elevation is restricted.</p><StaffWorkspace mode="head-office" branches={branches}/></section><section><h2>Role definitions</h2><RoleWorkspace roles={listRoles()}/></section></main>;
}
import { Suspense } from "react";

export default function LocalAdministrationPage() {
  return <Suspense fallback={<main className="admin-console" aria-busy="true"><p role="status">Loading local administration…</p></main>}><LocalAdministrationContent /></Suspense>;
}
