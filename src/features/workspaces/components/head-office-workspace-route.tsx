import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getManagementDataSource } from "@/server/management";
import { WorkspacePage } from "./workspace-page";
import { WorkspaceLoading } from "./workspace-loading";
import { getServerPrincipal, getLocalSignInRedirect } from "@/features/identity/server/local-auth";
import { hasHeadOfficeScope } from "@/features/identity/domain/permissions";

type OfficeSection = "overview" | "attention" | "branches" | "staff" | "settings" | "access" | "approvals" | "compliance" | "audit" | "reports" | "content" | "media" | "visual-studio" | "products" | "inventory" | "hero-carousel" | "simulation-orders" | "simulation-payments" | "simulation-deliveries";

export function HeadOfficeWorkspaceRoute({ section, reportSearch }: { section: OfficeSection; reportSearch?: string }) {
  return <Suspense fallback={<WorkspaceLoading label="Loading head-office preview" />}><WorkspacePage mode="head-office" section={section} reportSearch={reportSearch} /></Suspense>;
}

export async function HeadOfficeBranchRoute({ params }: { params: Promise<{ branchId: string }> }) {
  await connection();
  const principal = await getServerPrincipal();
  if (!principal) redirect(await getLocalSignInRedirect("/head-office/branches"));
  if (!hasHeadOfficeScope(principal)) notFound();
  const { branchId } = await params;
  const branch = await getManagementDataSource().getBranch(branchId);
  if (!branch) notFound();
  return <Suspense fallback={<WorkspaceLoading label="Loading branch details" />}><WorkspacePage mode="head-office" section="branch-detail" branch={branch} /></Suspense>;
}
