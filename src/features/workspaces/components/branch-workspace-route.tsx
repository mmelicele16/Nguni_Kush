import { getDefaultDevelopmentBranch, resolveDevelopmentBranch } from "../application/workspace-route-data";
import { WorkspacePage } from "./workspace-page";
import { getServerPrincipal, getLocalSignInRedirect } from "@/features/identity/server/local-auth";
import { hasHeadOfficeScope } from "@/features/identity/domain/permissions";
import { redirect, notFound } from "next/navigation";
import { connection } from "next/server";

type BranchSection = "overview" | "settings" | "staff" | "records" | "media" | "activity" | "compliance" | "product-information" | "inventory";

export async function BranchWorkspaceRoute({
  section,
  searchParams,
}: {
  section: BranchSection;
  searchParams: Promise<{ branchId?: string | string[] }>;
}) {
  await connection();
  const query = await searchParams;
  const branch = (await resolveDevelopmentBranch(query.branchId)) ?? (await getDefaultDevelopmentBranch());
  const principal = await getServerPrincipal();
  if (!principal) redirect(await getLocalSignInRedirect(`/branch?branchId=${branch.id}`));
  if (!hasHeadOfficeScope(principal) && !principal.branchIds.includes(branch.id)) notFound();
  return <WorkspacePage mode="branch" section={section} branch={branch} branchId={branch.id} />;
}
