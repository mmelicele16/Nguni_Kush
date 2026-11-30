"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SignOutButton } from "@/features/identity/components/sign-out-button";

export function AccountDialogButton({ mode = "customer" }: { mode?: "customer" | "management" }) {
  const [open, setOpen] = useState(false);
  const [customerAuthenticated, setCustomerAuthenticated] = useState<boolean | null>(null);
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

  useEffect(() => {
    if (mode !== "customer" || !open) return;
    let active = true;
    fetch("/api/dev/auth/profile", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : { authenticated: false })
      .then((value: { authenticated?: boolean }) => { if (active) setCustomerAuthenticated(value.authenticated === true); })
      .catch(() => { if (active) setCustomerAuthenticated(false); });
    return () => { active = false; };
  }, [mode, open]);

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
        <h2 id="account-dialog-title">{mode === "management" ? "Local identity controls" : "Local account access"}</h2>
        <p>
          {mode === "management" ? "Management access uses a local-only development identity. It is not production authentication." : "Local sign-in opens only the workspaces assigned to that development identity. Customer profiles and commercial activity are not enabled."}
        </p>
        {mode === "management" ? <div className="account-dialog__links"><Link className="button button--outline" href="/account" onClick={closeDialog}>Account profile</Link><Link className="button button--outline" href="/workspace" onClick={closeDialog}>Choose workspace</Link><SignOutButton onSignedOut={closeDialog} /></div> : customerAuthenticated ? <div className="account-dialog__links"><Link className="button button--primary" href="/account" onClick={closeDialog}>Account profile</Link><Link className="button button--outline" href="/workspace" onClick={closeDialog}>Choose workspace</Link><SignOutButton onSignedOut={closeDialog} /></div> : <div className="account-dialog__links"><Link className="button button--primary" href="/sign-in" onClick={closeDialog}>Sign in to a workspace</Link><Link className="button button--outline" href="/account" onClick={closeDialog}>Open account</Link><button className="button button--outline" type="button" onClick={closeDialog}>Done</button></div>}
      </dialog>
    </>
  );
}
