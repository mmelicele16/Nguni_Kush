import type { MembershipStatus, Session } from "../types";
import type { CityValue, DeliveryZone } from "../zones";
import type { IdMime } from "../files";

/** Fully validated, server-normalised registration data. */
export interface RegistrationData {
  fullName: string;
  email: string;
  phone: string; // +27…
  password: string;
  suburb: string;
  city: CityValue;
  zone: DeliveryZone;
  dateOfBirth: string; // YYYY-MM-DD
  agreementVersion: string;
  clientIp: string | null;
  idFile: { bytes: Uint8Array; mime: IdMime; size: number };
}

export type AuthResult =
  | { ok: true; next: string }
  | { ok: false; error: string; field?: "email" };

export interface AuthProvider {
  register(data: RegistrationData): Promise<AuthResult>;
  signIn(email: string, password: string): Promise<AuthResult>;
  signOut(): Promise<void>;
  getSession(): Promise<Session>;
}

export function statusToAccess(status: MembershipStatus): Session["access"] {
  switch (status) {
    case "active_member":
      return "member";
    case "pending_verification":
      return "pending";
    default:
      return "restricted";
  }
}
