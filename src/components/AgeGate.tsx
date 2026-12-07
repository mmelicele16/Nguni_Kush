"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "nk_age_verified_v1";
const EXIT_URL = "https://www.google.com";

type GateState = "checking" | "open" | "cleared" | "denied";

function readVerified(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    // Storage blocked (private mode etc.) — treat as not verified.
    return false;
  }
}

function writeVerified(): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, "true");
  } catch {
    // Non-fatal: visitor will simply be asked again next visit.
  }
}

/**
 * Blocking 18+ confirmation.
 *
 * - "checking": first paint, before localStorage is read. Renders an opaque
 *   cover so gated content never flashes for a first-time visitor.
 * - This is a *self-declaration* gate (UX + legal notice). Real age assurance
 *   happens at registration (DOB validation + ID document review) and is
 *   enforced server-side — never rely on this component for access control.
 */
export default function AgeGate() {
  const [state, setState] = useState<GateState>("checking");
  const confirmRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setState(readVerified() ? "cleared" : "open");
  }, []);

  const blocking = state === "checking" || state === "open" || state === "denied";

  useEffect(() => {
    document.body.dataset.gateOpen = blocking ? "true" : "false";
    return () => {
      delete document.body.dataset.gateOpen;
    };
  }, [blocking]);

  useEffect(() => {
    if (state === "open") confirmRef.current?.focus();
  }, [state]);

  // Keep keyboard focus trapped inside the dialog; Escape does NOT dismiss.
  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>("button, a[href]");
    if (focusable.length === 0) return;
    const first = focusable[0]!;
    const last = focusable[focusable.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }, []);

  if (state === "cleared") return null;

  if (state === "checking") {
    return <div className="fixed inset-0 z-[100] bg-forest-950" aria-hidden="true" />;
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-forest-950/95 p-4 backdrop-blur-md"
      onKeyDown={onKeyDown}
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="age-gate-title"
        aria-describedby="age-gate-desc"
        className="w-full max-w-md rounded-2xl border border-gold-500/30 bg-forest-900 p-8 text-center shadow-2xl"
      >
        <p className="font-display text-sm uppercase tracking-[0.3em] text-gold-500">
          Nguni Kush
        </p>

        {state === "open" ? (
          <>
            <h2 id="age-gate-title" className="mt-4 font-display text-3xl text-bone-100">
              Are you 18 or older?
            </h2>
            <p id="age-gate-desc" className="mt-3 text-sm leading-relaxed text-bone-300">
              This is a private collective for adults. You must be 18 years or older to enter.
              Membership additionally requires identity verification.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <button
                ref={confirmRef}
                type="button"
                onClick={() => {
                  writeVerified();
                  setState("cleared");
                }}
                className="rounded-full bg-gold-500 px-6 py-3 text-sm font-semibold text-forest-950 transition hover:bg-gold-300"
              >
                Yes, I&apos;m 18+
              </button>
              <button
                type="button"
                onClick={() => setState("denied")}
                className="rounded-full border border-bone-300/30 px-6 py-3 text-sm font-medium text-bone-100 transition hover:bg-forest-800"
              >
                No, I&apos;m under 18
              </button>
            </div>
            <p className="mt-6 text-xs text-bone-300/70">
              By entering you confirm you are of legal age and agree to our{" "}
              <a href="/terms" className="underline underline-offset-2 hover:text-gold-300">
                Terms
              </a>{" "}
              and{" "}
              <a href="/privacy" className="underline underline-offset-2 hover:text-gold-300">
                Privacy Policy
              </a>
              .
            </p>
          </>
        ) : (
          <>
            <h2 id="age-gate-title" className="mt-4 font-display text-3xl text-bone-100">
              Sorry, you can&apos;t enter
            </h2>
            <p id="age-gate-desc" className="mt-3 text-sm leading-relaxed text-bone-300">
              This site is only for adults aged 18 and over. Please come back when you&apos;re
              older.
            </p>
            <div className="mt-8 flex flex-col gap-3">
              <a
                href={EXIT_URL}
                className="rounded-full bg-gold-500 px-6 py-3 text-sm font-semibold text-forest-950 transition hover:bg-gold-300"
              >
                Leave site
              </a>
              <button
                type="button"
                onClick={() => setState("open")}
                className="text-xs text-bone-300/70 underline underline-offset-2 hover:text-gold-300"
              >
                I selected the wrong option
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
