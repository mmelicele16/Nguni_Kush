"use server";

import { isIP } from "node:net";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AGREEMENT_VERSION } from "@/lib/agreement";
import { MAX_ID_BYTES, isAllowedMime, sniffMime } from "@/lib/files";
import {
  firstErrorStep,
  normalisePhone,
  validateAll,
  type FieldErrors,
  type RegistrationValues,
} from "@/lib/validation";
import { isCityValue, zoneForCity } from "@/lib/zones";

export interface RegisterState {
  error?: string;
  fieldErrors?: FieldErrors;
  /** Wizard step to jump back to when the server rejects something. */
  step?: number;
}

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};

async function clientIp(): Promise<string | null> {
  const h = await headers();
  const raw = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip")?.trim() ?? "";
  return isIP(raw) ? raw : null;
}

export async function registerAction(_prev: RegisterState, fd: FormData): Promise<RegisterState> {
  const values: RegistrationValues = {
    fullName: str(fd, "fullName"),
    email: str(fd, "email"),
    phone: str(fd, "phone"),
    password: str(fd, "password"),
    suburb: str(fd, "suburb"),
    city: str(fd, "city"),
    dateOfBirth: str(fd, "dateOfBirth"),
    agreement: str(fd, "agreement") === "true",
  };

  // 1. Re-run ALL validation server-side (client checks are UX only).
  const fieldErrors = validateAll(values);

  // 2. ID document: size, declared type, and real type from magic bytes.
  const file = fd.get("idDocument");
  let idFile: { bytes: Uint8Array; mime: ReturnType<typeof sniffMime> & string; size: number } | null = null;
  if (!(file instanceof File) || file.size === 0) {
    fieldErrors.idDocument = "Upload a photo or PDF of your ID document.";
  } else if (file.size > MAX_ID_BYTES) {
    fieldErrors.idDocument = "That file is too large (max 5 MB).";
  } else if (!isAllowedMime(file.type)) {
    fieldErrors.idDocument = "Use a JPG, PNG or PDF file.";
  } else {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const real = sniffMime(bytes);
    if (!real) fieldErrors.idDocument = "That doesn't look like a valid JPG, PNG or PDF.";
    else idFile = { bytes, mime: real, size: bytes.byteLength };
  }

  if (Object.keys(fieldErrors).length > 0 || !idFile) {
    return { fieldErrors, step: Math.max(firstErrorStep(fieldErrors), 0) };
  }

  const phone = normalisePhone(values.phone);
  if (!phone || !isCityValue(values.city)) return { error: "Please check your details and try again." };

  // 3. Register. Result handling is outside try/catch so redirect() can throw.
  let result;
  try {
    result = await auth.register({
      fullName: values.fullName.trim(),
      email: values.email.trim().toLowerCase(),
      phone,
      password: values.password,
      suburb: values.suburb.trim(),
      city: values.city,
      zone: zoneForCity(values.city),
      dateOfBirth: values.dateOfBirth,
      agreementVersion: AGREEMENT_VERSION,
      clientIp: await clientIp(),
      idFile,
    });
  } catch (err) {
    console.error("register failed:", err);
    return { error: "Something went wrong on our side. Please try again." };
  }

  if (!result.ok) {
    return result.field
      ? { fieldErrors: { [result.field]: result.error }, step: 0 }
      : { error: result.error };
  }
  redirect(result.next);
}
