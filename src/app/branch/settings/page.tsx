import { Suspense } from "react";
import { BranchWorkspaceRoute } from "@/features/workspaces/components/branch-workspace-route";
import { WorkspaceLoading } from "@/features/workspaces/components/workspace-loading";

export default function BranchSettings({ searchParams }: { searchParams: Promise<{ branchId?: string | string[] }> }) {
  return <Suspense fallback={<WorkspaceLoading label="Loading branch settings" />}><BranchWorkspaceRoute section="settings" searchParams={searchParams} /></Suspense>;
}
