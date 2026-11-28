import { Suspense } from "react";
import { BranchWorkspaceRoute } from "@/features/workspaces/components/branch-workspace-route";
import { WorkspaceLoading } from "@/features/workspaces/components/workspace-loading";

export default function BranchMedia({ searchParams }: { searchParams: Promise<{ branchId?: string | string[] }> }) {
  return <Suspense fallback={<WorkspaceLoading label="Loading media library" />}><BranchWorkspaceRoute section="media" searchParams={searchParams} /></Suspense>;
}
