import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { PublicInformationPage } from "@/features/storefront/components/public-information-page";
import { BranchPreviewActions } from "@/features/storefront/components/branch-preview-actions";
import { loadStorefrontHome, loadStorefrontBranchCatalogue } from "@/server/storefront";

export const metadata = { title: "Branch information · Nguni_Kush" };

async function BranchInformationContent({ params }: { params: Promise<{ branchId: string }> }) {
  await connection();
  const { branchId } = await params;
  const data = await loadStorefrontHome();
  const branch = data.branches.find((item) => item.id === branchId);
  if (!branch) notFound();
  const catalogue = await loadStorefrontBranchCatalogue(branch.id);
  return <PublicInformationPage eyebrow="Development branch" title={branch.displayName}>
    <section className="branch-information-panel" aria-labelledby="branch-information-heading">
      <h2 id="branch-information-heading">Branch preview information</h2>
      <p>Development placeholder · public location details have not been supplied.</p>
      <dl><div><dt>Branch identity</dt><dd>{branch.displayName}</dd></div><div><dt>Address</dt><dd>Not configured</dd></div><div><dt>Contact</dt><dd>Not configured</dd></div><div><dt>Operating hours</dt><dd>Not configured</dd></div><div><dt>Catalogue preview</dt><dd>{catalogue?.listings.length ? "Awaiting verified public details" : "No public listings configured"}</dd></div></dl>
      <p className="branch-information-panel__notice">Selection is for local preview context only. No availability or commercial service is represented.</p>
      <Link className="branch-directory__catalogue branch-information-panel__catalogue-link" href={`/merchandise?branchId=${encodeURIComponent(branch.id)}`}>Browse synthetic demo merchandise</Link>
      <BranchPreviewActions branches={data.branches} branchId={branch.id} />
    </section>
    <p><Link href="/branches">← Back to all branches</Link></p>
  </PublicInformationPage>;
}

export default function BranchInformationPage({ params }: { params: Promise<{ branchId: string }> }) {
  return <Suspense fallback={<PublicInformationPage eyebrow="Development branch" title="Branch information"><p role="status">Loading branch preview information…</p></PublicInformationPage>}><BranchInformationContent params={params} /></Suspense>;
}
