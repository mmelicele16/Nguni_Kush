import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getServerPrincipal, getLocalAccountProfile } from "@/features/identity/server/local-auth";
import { PublicInformationPage } from "@/features/storefront/components/public-information-page";
import { SignOutButton } from "@/features/identity/components/sign-out-button";

export const metadata = { title: "Account · Nguni_Kush" };
async function AccountContent() {
  await connection();
  const principal = await getServerPrincipal();
  if (!principal) return <PublicInformationPage eyebrow="Account" title="Your account"><p className="public-info-lead">Customer profiles are not connected in this local preview.</p><p><Link className="button button--dark" href="/sign-in">Sign in to a local workspace</Link></p><p>Local development identities are used only to review the management workspaces; this does not enable customer purchases or accounts.</p></PublicInformationPage>;
  const profile = await getLocalAccountProfile(principal);
  return <PublicInformationPage eyebrow="Local account" title={`Welcome, ${principal.displayName}`}><p className="public-info-lead">Development identity · not production authentication.</p><dl className="account-summary"><div><dt>Username</dt><dd>{profile.username}</dd></div><div><dt>Granted roles</dt><dd>{profile.roleIds.length ? profile.roleIds.join(", ") : "No roles assigned"}</dd></div><div><dt>Branch assignments</dt><dd>{profile.branchIds.length ? profile.branchIds.length : "None"}</dd></div></dl><h2>Available workspaces</h2><ul className="public-branch-list">{profile.workspaces.map((workspace) => <li key={workspace.href}><div><h3>{workspace.label}</h3><p>Access is determined by this local account&apos;s server-checked permissions.</p></div><Link href={workspace.href}>Open</Link></li>)}</ul><SignOutButton /></PublicInformationPage>;
}

export default function AccountPage() {
  return <Suspense fallback={<main className="storefront-shell" aria-busy="true"><p role="status">Loading local account…</p></main>}><AccountContent /></Suspense>;
}
