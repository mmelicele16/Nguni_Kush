import Link from "next/link";
import { PublicInformationPage } from "@/features/storefront/components/public-information-page";
import { loadStorefrontHome } from "@/server/storefront";
export const metadata = { title: "Branches · Nguni_Kush", description: "Development branch placeholders." };
export default async function BranchesPage() {
  const data = await loadStorefrontHome();
  return <PublicInformationPage eyebrow="Branch directory" title="Choose a preview branch"><p className="public-info-lead">Explore a branch preview or browse its synthetic merchandise collection.</p><ul className="public-branch-list customer-branch-directory">{data.branches.map((branch, index) => <li key={branch.id}><div className="branch-directory__identity"><span className="public-branch-list__number">0{index + 1}</span><div><h2>{branch.displayName}</h2><p>Development placeholder · public location details not supplied.</p></div></div><div className="branch-directory__actions"><Link className="branch-directory__details" href={`/branches/${encodeURIComponent(branch.id)}`} aria-label={`Open ${branch.displayName} details`}>View details</Link><Link className="branch-directory__catalogue" href={`/merchandise?branchId=${encodeURIComponent(branch.id)}`}>Browse synthetic demo merchandise</Link></div></li>)}</ul></PublicInformationPage>;
}
