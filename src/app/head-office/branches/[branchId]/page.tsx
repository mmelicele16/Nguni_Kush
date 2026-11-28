import { Suspense } from "react";
import { HeadOfficeBranchRoute } from "@/features/workspaces/components/head-office-workspace-route";
import { WorkspaceLoading } from "@/features/workspaces/components/workspace-loading";

export default function BranchDetail({ params }: { params: Promise<{ branchId: string }> }) {
  return <Suspense fallback={<WorkspaceLoading label="Loading branch details" />}><HeadOfficeBranchRoute params={params} /></Suspense>;
}
