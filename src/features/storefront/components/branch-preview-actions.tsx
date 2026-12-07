"use client";

import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { useBranchContext } from "../application/branch-context";
import type { BranchOption } from "../domain/models";

export function BranchPreviewActions({ branches, branchId }: { branches: readonly BranchOption[]; branchId: string }) {
  const router = useRouter();
  const { selectedBranchId, selectBranch } = useBranchContext(branches);
  const selected = selectedBranchId === branchId;
  return <div className="branch-preview-actions"><button className="button--outline" type="button" aria-pressed={selected} onClick={() => selectBranch(branchId)}>{selected ? "Selected preview branch" : "Use this preview branch"}</button><button className="button-primary" type="button" onClick={() => { selectBranch(branchId); router.push("/"); }}>Open storefront <AppIcon name="arrow" /></button></div>;
}
