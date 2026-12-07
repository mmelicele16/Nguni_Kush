"use client";

import { useActionState, useEffect, useRef, useState, startTransition } from "react";
import { AGREEMENT_POINTS } from "@/lib/agreement";
import { Field, inputClass } from "@/components/forms/Field";
import { ID_ACCEPT, MAX_ID_BYTES, formatBytes, isAllowedMime } from "@/lib/files";
import { CITY_OPTIONS } from "@/lib/zones";
import {
  STEP_FIELDS,
  maxAdultDob,
  validateAccount,
  validateAgreement,
  validateAll,
  validateDelivery,
  validateIdentity,
  firstErrorStep,
  type FieldErrors,
  type RegistrationValues,
} from "@/lib/validation";
import { registerAction, type RegisterState } from "./actions";

const STEPS = ["Account", "Delivery", "Verification", "Agreement"] as const;

const INITIAL: RegistrationValues = {
  fullName: "",
  email: "",
  phone: "",
  password: "",
  suburb: "",
  city: "",
  dateOfBirth: "",
  agreement: false,
};

function validateStep(step: number, v: RegistrationValues): FieldErrors {
  return [validateAccount, validateDelivery, validateIdentity, validateAgreement][step]?.(v) ?? {};
}

export default function JoinForm() {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<RegistrationValues>(INITIAL);
  const [idFile, setIdFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | undefined>();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [state, formAction, pending] = useActionState<RegisterState, FormData>(registerAction, {});
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Surface server-side rejections: jump to the offending step.
  useEffect(() => {
    if (state.fieldErrors) {
      setErrors(state.fieldErrors);
      if (typeof state.step === "number") setStep(state.step);
    }
  }, [state]);

  // Move focus to the step heading so screen-reader and keyboard users keep their place.
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const set = <K extends keyof RegistrationValues>(k: K, v: RegistrationValues[K]) => {
    setValues((prev) => ({ ...prev, [k]: v }));
    setErrors((prev) => ({ ...prev, [k]: undefined }));
  };

  const stepErrors = (n: number): FieldErrors => {
    const e = validateStep(n, values);
    if (n === 2 && !idFile && !fileError) e.idDocument = "Upload a photo or PDF of your ID document.";
    if (n === 2 && fileError) e.idDocument = fileError;
    return e;
  };

  const next = () => {
    const e = stepErrors(step);
    setErrors(e);
    if (Object.keys(e).length === 0) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const pickFile = (f: File | null) => {
    setErrors((p) => ({ ...p, idDocument: undefined }));
    if (!f) {
      setIdFile(null);
      setFileError(undefined);
      return;
    }
    if (f.size > MAX_ID_BYTES) setFileError(`That file is too large (${formatBytes(f.size)}). Max 5 MB.`);
    else if (!isAllowedMime(f.type)) setFileError("Use a JPG, PNG or PDF file.");
    else setFileError(undefined);
    setIdFile(f);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const all = validateAll(values);
    if (!idFile) all.idDocument = "Upload a photo or PDF of your ID document.";
    else if (fileError) all.idDocument = fileError;
    if (Object.keys(all).length > 0) {
      setErrors(all);
      setStep(Math.max(firstErrorStep(all), 0));
      return;
    }
    const fd = new FormData();
    (Object.keys(values) as (keyof RegistrationValues)[]).forEach((k) => fd.set(k, String(values[k])));
    fd.set("idDocument", idFile as File);
    startTransition(() => formAction(fd));
  };

  const last = step === STEPS.length - 1;

  return (
    <form onSubmit={submit} noValidate className="space-y-8" aria-label="Member registration">
      {/* Progress */}
      <ol className="flex items-center gap-2" aria-label="Progress">
        {STEPS.map((label, i) => (
          <li
            key={label}
            aria-current={i === step ? "step" : undefined}
            className="flex flex-1 flex-col gap-1.5"
          >
            <span className={`h-1 rounded-full ${i <= step ? "bg-gold-500" : "bg-white/10"}`} />
            <span className={`text-[11px] ${i === step ? "text-gold-300" : "text-bone-300/60"}`}>
              <span className="sr-only">Step </span>
              {i + 1}. {label}
            </span>
          </li>
        ))}
      </ol>

      <h2 ref={headingRef} tabIndex={-1} className="font-display text-2xl text-bone-100 outline-none">
        {["Create your account", "Where do we deliver?", "Verify you're an adult", "Membership Agreement"][step]}
      </h2>

      {state.error && (
        <p role="alert" className="rounded-xl border border-red-400/40 bg-red-400/10 p-4 text-sm text-red-200">
          {state.error}
        </p>
      )}

      {step === 0 && (
        <div className="space-y-5">
          <Field label="Full name" name="fullName" autoComplete="name" value={values.fullName}
            onChange={(e) => set("fullName", e.target.value)} error={errors.fullName} />
          <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email"
            value={values.email} onChange={(e) => set("email", e.target.value)} error={errors.email} />
          <Field label="Mobile number" name="phone" type="tel" autoComplete="tel" inputMode="tel"
            placeholder="082 123 4567" value={values.phone}
            onChange={(e) => set("phone", e.target.value)} error={errors.phone}
            hint="Used for delivery updates." />
          <Field label="Password" name="password" type="password" autoComplete="new-password"
            value={values.password} onChange={(e) => set("password", e.target.value)}
            error={errors.password} hint="At least 10 characters." />
        </div>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <Field label="Suburb or town" name="suburb" autoComplete="address-level2" value={values.suburb}
            onChange={(e) => set("suburb", e.target.value)} error={errors.suburb} placeholder="e.g. Sandton" />
          <Field label="City" name="city" error={errors.city}
            hint="Johannesburg, Pretoria, Cape Town and Durban members can use Same-Day Express.">
            <select
              id="city"
              name="city"
              value={values.city}
              onChange={(e) => set("city", e.target.value)}
              aria-invalid={errors.city ? true : undefined}
              className={`${inputClass} ${errors.city ? "border-red-400/70" : "border-white/15"}`}
            >
              <option value="">Select a city…</option>
              {CITY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </Field>
          <p className="text-xs text-bone-300/70">
            You&apos;ll confirm your full street address at checkout.
          </p>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <Field label="Date of birth" name="dateOfBirth" type="date" autoComplete="bday"
            max={maxAdultDob()} min="1900-01-01" value={values.dateOfBirth}
            onChange={(e) => set("dateOfBirth", e.target.value)} error={errors.dateOfBirth}
            hint="You must be 18 or older." />

          <Field label="ID document" name="idDocument" error={errors.idDocument}
            hint="South African ID, passport or driver's licence. JPG, PNG or PDF, max 5 MB.">
            <input
              id="idDocument"
              name="idDocumentPicker"
              type="file"
              accept={ID_ACCEPT}
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
              aria-invalid={errors.idDocument ? true : undefined}
              className={`${inputClass} border-white/15 file:mr-4 file:rounded-full file:border-0 file:bg-gold-500 file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-forest-950`}
            />
          </Field>
          {idFile && !fileError && (
            <p className="text-xs text-moss-300">
              Selected: {idFile.name} ({formatBytes(idFile.size)})
            </p>
          )}
          <div className="rounded-xl border border-gold-500/25 bg-gold-500/5 p-4 text-xs leading-relaxed text-bone-300">
            Your ID is used only to confirm your age and identity. It is stored privately, seen only by
            authorised staff, and deleted after the retention period in our{" "}
            <a href="/privacy" target="_blank" className="text-gold-300 underline underline-offset-2">
              Privacy Policy
            </a>
            .
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5">
          <div className="max-h-64 overflow-y-auto rounded-xl border border-white/10 bg-forest-950 p-5">
            <p className="mb-3 text-xs uppercase tracking-widest text-gold-500">
              Private Collective Membership Agreement (draft)
            </p>
            <ul className="list-disc space-y-3 pl-5 text-sm text-bone-300">
              {AGREEMENT_POINTS.map((p) => <li key={p}>{p}</li>)}
            </ul>
            <a href="/terms" target="_blank" className="mt-4 inline-block text-xs text-gold-300 underline underline-offset-2">
              Read the full terms
            </a>
          </div>
          <label className="flex cursor-pointer items-start gap-3 text-sm text-bone-100">
            <input
              type="checkbox"
              name="agreement"
              checked={values.agreement}
              onChange={(e) => set("agreement", e.target.checked)}
              aria-invalid={errors.agreement ? true : undefined}
              aria-describedby={errors.agreement ? "agreement-error" : undefined}
              className="mt-0.5 h-4 w-4 accent-[var(--color-gold-500)]"
            />
            <span>I have read and accept the Private Collective Membership Agreement.</span>
          </label>
          {errors.agreement && (
            <p id="agreement-error" role="alert" className="text-xs text-red-300">{errors.agreement}</p>
          )}
          <p className="text-xs text-bone-300/70">
            After you submit, your membership is <strong className="text-bone-100">pending verification</strong>{" "}
            until our team has reviewed your ID.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(s - 1, 0))}
          disabled={step === 0 || pending}
          className="rounded-full border border-bone-300/30 px-6 py-2.5 text-sm text-bone-100 transition hover:bg-forest-700 disabled:invisible"
        >
          Back
        </button>
        {last ? (
          <button
            type="submit"
            disabled={pending}
            className="rounded-full bg-gold-500 px-8 py-2.5 text-sm font-semibold text-forest-950 transition hover:bg-gold-300 disabled:opacity-60"
          >
            {pending ? "Submitting…" : "Submit application"}
          </button>
        ) : (
          <button
            type="button"
            onClick={next}
            className="rounded-full bg-gold-500 px-8 py-2.5 text-sm font-semibold text-forest-950 transition hover:bg-gold-300"
          >
            Continue
          </button>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {STEP_FIELDS[step]?.length ? `Step ${step + 1} of ${STEPS.length}` : ""}
      </p>
    </form>
  );
}
