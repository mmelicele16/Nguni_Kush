"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SignOutButton } from "@/features/identity/components/sign-out-button";

export function AccountDialogButton({ mode = "customer" }: { mode?: "customer" | "management" }) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    if (!open && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }
  }, [open]);

  function closeDialog() {
    const dialog = dialogRef.current;
    if (dialog && typeof dialog.close === "function") dialog.close();
    else setOpen(false);
  }

  return (
    <>
      <button className="account-button" type="button" onClick={() => setOpen(true)}>
        Account
      </button>
      <dialog
        ref={dialogRef}
        className="account-dialog"
        aria-labelledby="account-dialog-title"
        onClose={() => setOpen(false)}
      >
        <div className="account-dialog__topline">
          <p className="eyebrow">Local preview</p>
          <button type="button" className="icon-button" onClick={closeDialog}>
            <span aria-hidden="true">×</span>
            <span className="sr-only">Close account information</span>
          </button>
        </div>
        <h2 id="account-dialog-title">{mode === "management" ? "Local identity controls" : "Customer accounts are not connected"}</h2>
        <p>
          {mode === "management" ? "Management access uses a local-only development identity. It is not production authentication." : "This customer preview does not include customer accounts or sign-in."}
        </p>
        {mode === "management" ? <SignOutButton /> : <><Link className="button button--primary" href="/account" onClick={closeDialog}>Open account</Link><button className="button button--outline" type="button" onClick={closeDialog}>Done</button></>}
      </dialog>
    </>
  );
}
