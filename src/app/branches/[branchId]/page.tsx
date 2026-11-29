import { Suspense, use } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicInformationPage } from "@/features/storefront/components/public-information-page";
import { loadStorefrontHome } from "@/server/storefront";
import { PublicBranchSelect } from "@/features/storefront/components/public-branch-select";
export const metadata = { title: "Branch preview · Nguni_Kush", description: "Development branch placeholder." };
function BranchPublicContent({ params }: { params: Promise<{ branchId: string }> }) {
  const { branchId } = use(params);
  return <BranchPublicDetails branchId={branchId} />;
}

async function BranchPublicDetails({ branchId }: { branchId: string }) {
  const data = await loadStorefrontHome();
  const branch = data.branches.find((item) => item.id === branchId);
  if (!branch) notFound();
  return <PublicInformationPage eyebrow="Branch preview · placeholder" title={branch.displayName}><section className="public-pending"><h2>Public details are not configured</h2><p>No public address, contact details, approved imagery, or operating hours have been supplied for this placeholder. Internal branch settings are not automatically exposed publicly.</p><p>This page does not imply branch availability or commercial operation.</p><PublicBranchSelect branches={data.branches} branchId={branch.id}/><p><Link href="/branches">Choose a different branch</Link></p></section></PublicInformationPage>;
}

export default function BranchPublicPage({ params }: { params: Promise<{ branchId: string }> }) {
  return <Suspense fallback={<main className="storefront-shell" aria-busy="true"><p className="sr-only" role="status">Loading branch preview</p></main>}><BranchPublicContent params={params} /></Suspense>;
}
