"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import { AppIcon } from "@/components/app-icon";
import { useBranchContext } from "../application/branch-context";
import type { BranchOption } from "../domain/models";

export interface CustomerBranchPickerHandle {
  open: () => void;
}

interface CustomerBranchPickerProps {
  branches: readonly BranchOption[];
  selectedBranchId?: string;
  compact?: boolean;
  onSelectionChange?: (branchId: string | null) => void;
}

export const CustomerBranchPicker = forwardRef<CustomerBranchPickerHandle, CustomerBranchPickerProps>(
  function CustomerBranchPicker({ branches, selectedBranchId: selectedBranchIdProp, compact = false, onSelectionChange }, ref) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const { selectedBranchId: storedBranchId, selectBranch, clearBranch } = useBranchContext(branches);
    const selectedBranchId = selectedBranchIdProp ?? storedBranchId;
    const selectedBranch = branches.find((branch) => branch.id === selectedBranchId);

    function open() {
      const dialog = dialogRef.current;
      if (!dialog) return;
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }

    function close() {
      const dialog = dialogRef.current;
      if (!dialog) return;
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }

    useImperativeHandle(ref, () => ({ open }));

    function chooseBranch(branchId: string) {
      if (!branches.some((branch) => branch.id === branchId)) return;
      selectBranch(branchId);
      onSelectionChange?.(branchId);
      close();
    }

    function chooseAllBranches() {
      clearBranch();
      onSelectionChange?.(null);
      close();
    }

    const triggerLabel = selectedBranch ? "Change preview branch" : "Choose a preview branch";

    return <>
      <button
        type="button"
        className={`customer-branch-context${compact ? " customer-branch-context--compact" : ""}`}
        onClick={open}
        aria-haspopup="dialog"
        aria-label={triggerLabel}
      >
        <span className="customer-branch-context__icon"><AppIcon name="branch" /></span>
        <span><small>{compact ? "Browse from" : "Preview branch"}</small><strong>{selectedBranch?.displayName ?? "Choose a branch"}</strong></span>
        <AppIcon name="arrow" className="customer-branch-context__arrow" />
      </button>
      <dialog
        className="branch-sheet"
        ref={dialogRef}
        aria-labelledby="customer-branch-picker-title"
        onClick={(event) => { if (event.target === dialogRef.current) close(); }}
      >
        <div className="branch-sheet__handle" aria-hidden="true" />
        <div className="branch-sheet__header">
          <div><p className="eyebrow">Local preview</p><h2 id="customer-branch-picker-title">Choose a branch</h2></div>
          <button type="button" className="icon-button" aria-label="Close branch selection" onClick={close}><AppIcon name="close" /></button>
        </div>
        <p className="branch-sheet__intro">Choose a development branch context for the preview. This does not confirm availability.</p>
        <div className="branch-sheet__options">
          <button type="button" aria-pressed={!selectedBranch} onClick={chooseAllBranches}>
            <span className="branch-sheet__number">ALL</span>
            <span><strong>All branch previews</strong><small>Clear the selected branch</small></span>
            <AppIcon name={!selectedBranch ? "check" : "arrow"} />
          </button>
          {branches.map((branch, index) => <button type="button" key={branch.id} aria-pressed={branch.id === selectedBranchId} onClick={() => chooseBranch(branch.id)}>
            <span className="branch-sheet__number">0{index + 1}</span>
            <span><strong>{branch.displayName}</strong><small>Development placeholder · view information</small></span>
            <AppIcon name={branch.id === selectedBranchId ? "check" : "arrow"} />
          </button>)}
        </div>
      </dialog>
    </>;
  },
);

CustomerBranchPicker.displayName = "CustomerBranchPicker";
