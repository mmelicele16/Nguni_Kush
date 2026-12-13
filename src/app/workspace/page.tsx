import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getLocalAccountProfile, getServerPrincipal, getLocalSignInRedirect } from "@/features/identity/server/local-auth";
import { PublicInformationPage } from "@/features/storefront/components/public-information-page";

export const metadata = { title: "Choose workspace · Nguni_Kush" };
async function WorkspaceSelectorContent() {
  await connection();
  const principal = await getServerPrincipal();
  if (!principal) redirect(await getLocalSignInRedirect("/workspace"));
  const profile = await getLocalAccountProfile(principal);
  return <PublicInformationPage eyebrow="Local identity" title="Choose a workspace"><p className="public-info-lead">Signed in as {profile.displayName}. Only workspaces allowed by this account are shown.</p><ul className="public-branch-list">{profile.workspaces.map((item) => <li key={item.href}><div><h2>{item.label}</h2><p>Local development preview · access is checked on the server.</p></div><Link href={item.href}>Continue</Link></li>)}</ul></PublicInformationPage>;
}
export default function WorkspaceSelectorPage() {
  return <Suspense fallback={<main className="storefront-shell" aria-busy="true"><p role="status">Loading available workspaces…</p></main>}><WorkspaceSelectorContent /></Suspense>;
}
