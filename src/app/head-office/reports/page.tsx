import { Suspense } from "react";
import { HeadOfficeWorkspaceRoute } from "@/features/workspaces/components/head-office-workspace-route";
import { WorkspaceLoading } from "@/features/workspaces/components/workspace-loading";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function Reporting({ searchParams }: Props) {
  return <Suspense fallback={<WorkspaceLoading label="Loading reports" />}><ReportingContent searchParams={searchParams} /></Suspense>;
}

async function ReportingContent({ searchParams }: Props) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") query.set(key, value);
    else if (Array.isArray(value)) for (const item of value) query.append(key, item);
  }
  return <HeadOfficeWorkspaceRoute section="reports" reportSearch={query.toString()} />;
}
