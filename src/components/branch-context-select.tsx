"use client";

import { useRouter } from "next/navigation";
import type { BranchOption } from "../features/storefront/domain/models";

export function BranchContextSelect({
  branches,
  selectedBranchId,
}: {
  branches: readonly BranchOption[];
  selectedBranchId: string;
}) {
  const router = useRouter();

  return (
    <div className="branch-context-control">
      <label htmlFor="workspace-branch-context">Preview branch</label>
      <select
        id="workspace-branch-context"
        value={selectedBranchId}
        onChange={(event) => router.push(`/branch?branchId=${encodeURIComponent(event.target.value)}`)}
      >
        {branches.map((branch) => (
          <option key={branch.id} value={branch.id}>{branch.displayName}</option>
        ))}
      </select>
      <span>Preview context only · not an account permission</span>
    </div>
  );
}
