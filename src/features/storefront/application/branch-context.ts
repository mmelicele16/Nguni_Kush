"use client";

import { useSyncExternalStore } from "react";
import type { BranchOption } from "../domain/models";

const STORAGE_KEY = "nguni-kush.preview-branch.v1";

/** Read the current public branch preference at an interaction boundary. */
export function getStoredBranchId(branches: readonly BranchOption[]): string | null {
  try {
    const storedId = window.localStorage.getItem(STORAGE_KEY);
    return storedId && branches.some((branch) => branch.id === storedId) ? storedId : "";
  } catch {
    return null;
  }
}

/** Persist only a public placeholder branch id; the server remains authoritative for branch data. */
export function useBranchContext(branches: readonly BranchOption[]) {
  const selectedBranchId = useSyncExternalStore(
    (listener) => {
      window.addEventListener("storage", listener);
      window.addEventListener("nguni-branch-context", listener);
      return () => {
        window.removeEventListener("storage", listener);
        window.removeEventListener("nguni-branch-context", listener);
      };
    },
    () => getStoredBranchId(branches) ?? "",
    () => "",
  );

  function selectBranch(branchId: string) {
    if (!branches.some((branch) => branch.id === branchId)) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, branchId);
    } catch {
      // Selection remains available for this page when browser storage is unavailable.
    }
    window.dispatchEvent(new Event("nguni-branch-context"));
  }

  function clearBranch() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // The current page remains usable when browser storage is unavailable.
    }
    window.dispatchEvent(new Event("nguni-branch-context"));
  }

  return { selectedBranchId, selectBranch, clearBranch };
}
