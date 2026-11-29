import { Suspense } from "react";
import { BranchWorkspaceRoute } from "@/features/workspaces/components/branch-workspace-route";
import { WorkspaceLoading } from "@/features/workspaces/components/workspace-loading";
export default function BranchProductInformation({searchParams}:{searchParams:Promise<{branchId?:string|string[]}>}){return <Suspense fallback={<WorkspaceLoading label="Loading associated internal product information"/>}><BranchWorkspaceRoute section="product-information" searchParams={searchParams}/></Suspense>;}
