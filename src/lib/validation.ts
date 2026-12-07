import { isCityValue } from "./zones";

/** Shared by the client form (fast feedback) AND the server action (authority). */

export interface RegistrationValues {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  suburb: string;
  city: string;
  dateOfBirth: string; // YYYY-MM-DD
  agreement: boolean;
}

export type FieldName = keyof RegistrationValues | "idDocument";
export type FieldErrors = Partial<Record<FieldName, string>>;

export const STEP_FIELDS: FieldName[][] = [
  ["fullName", "email", "phone", "password"],
  ["suburb", "city"],
  ["dateOfBirth", "idDocument"],
  ["agreement"],
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Accepts 0XXXXXXXXX, 27XXXXXXXXX, +27XXXXXXXXX (spaces/dashes/brackets ok). Returns +27… or null. */
export function normalisePhone(raw: string): string | null {
  const s = raw.replace(/[\s()-]/g, "");
  if (/^0\d{9}$/.test(s)) return `+27${s.slice(1)}`;
  if (/^27\d{9}$/.test(s)) return `+${s}`;
  if (/^\+27\d{9}$/.test(s)) return s;
  return null;
}

/** Strict calendar-valid YYYY-MM-DD → Date (local), else null. */
export function parseDob(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date;
}

export function ageOn(dob: Date, today: Date): number {
  let age = today.getFullYear() - dob.getFullYear();
  const beforeBirthday =
    today.getMonth() < dob.getMonth() ||
    (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

/** Latest DOB (YYYY-MM-DD) that is 18+ today — for the date input's `max`. */
export function maxAdultDob(today = new Date()): string {
  const d = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function validateAccount(v: RegistrationValues): FieldErrors {
  const e: FieldErrors = {};
  const name = v.fullName.trim();
  if (name.length < 2 || name.length > 120) e.fullName = "Enter your full name.";
  if (!EMAIL_RE.test(v.email.trim()) || v.email.length > 254) e.email = "Enter a valid email address.";
  if (!normalisePhone(v.phone)) e.phone = "Enter a South African number, e.g. 082 123 4567.";
  if (v.password.length < 10) e.password = "Use at least 10 characters.";
  else if (v.password.length > 128) e.password = "Password is too long (max 128).";
  return e;
}

export function validateDelivery(v: RegistrationValues): FieldErrors {
  const e: FieldErrors = {};
  const sub = v.suburb.trim();
  if (sub.length < 2 || sub.length > 80) e.suburb = "Enter your suburb or town.";
  if (!isCityValue(v.city)) e.city = "Choose a city.";
  return e;
}

export function validateIdentity(v: RegistrationValues, today = new Date()): FieldErrors {
  const e: FieldErrors = {};
  const dob = parseDob(v.dateOfBirth);
  if (!dob) e.dateOfBirth = "Enter your date of birth.";
  else {
    const age = ageOn(dob, today);
    if (age < 18) e.dateOfBirth = "You must be 18 or older to join.";
    else if (age > 120) e.dateOfBirth = "Check your date of birth.";
  }
  return e;
}

export function validateAgreement(v: RegistrationValues): FieldErrors {
  return v.agreement ? {} : { agreement: "You must accept the Membership Agreement to join." };
}

export function validateAll(v: RegistrationValues, today = new Date()): FieldErrors {
  return {
    ...validateAccount(v),
    ...validateDelivery(v),
    ...validateIdentity(v, today),
    ...validateAgreement(v),
  };
}

/** Index of the first wizard step containing an error, or -1. */
export function firstErrorStep(errors: FieldErrors): number {
  return STEP_FIELDS.findIndex((fields) => fields.some((f) => errors[f]));
}
