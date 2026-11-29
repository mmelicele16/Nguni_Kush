"use client";
import { useBranchContext } from "../application/branch-context";
import type { BranchOption } from "../domain/models";
export function PublicBranchSelect({branches,branchId}:{branches:readonly BranchOption[];branchId:string}){
  const {selectedBranchId,selectBranch}=useBranchContext(branches);const selected=selectedBranchId===branchId;
  return <button className="button button--dark" type="button" aria-pressed={selected} onClick={()=>selectBranch(branchId)}>{selected?"Selected preview branch":"Use this preview branch"}</button>;
}
