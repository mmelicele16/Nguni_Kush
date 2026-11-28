"use client";

import { useEffect, useRef, useState } from "react";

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
        {mode === "management" ? <button className="button button--primary" type="button" onClick={async()=>{const csrf=document.cookie.split("; ").find(value=>value.startsWith("nguni_dev_csrf="))?.split("=")[1]??"";await fetch("/api/dev/auth/sign-out",{method:"POST",headers:{"X-CSRF-Token":csrf}});window.location.replace(new URL("/sign-in",window.location.origin).toString());}}>Sign out</button> : <button className="button button--primary" type="button" onClick={closeDialog}>Done</button>}
      </dialog>
    </>
  );
}
