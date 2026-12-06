import Link from "next/link";
import { PublicInformationPage } from "@/features/storefront/components/public-information-page";
import { loadStorefrontHome } from "@/server/storefront";
export const metadata = { title: "Branches · Nguni_Kush", description: "Development branch placeholders." };
export default async function BranchesPage() {
  const data = await loadStorefrontHome();
  return <PublicInformationPage eyebrow="Branch directory" title="Choose a preview branch"><p className="public-info-lead">These four entries are generic development placeholders, not confirmed public locations.</p><ul className="public-branch-list">{data.branches.map((branch, index) => <li key={branch.id}><span className="public-branch-list__number">0{index + 1}</span><div><h2>{branch.displayName}</h2><p>Placeholder · public address, contact and operating hours are not configured.</p></div><Link href={`/branches/${encodeURIComponent(branch.id)}`}>View {branch.displayName}</Link></li>)}</ul></PublicInformationPage>;
}
