import "server-only";
import { randomUUID } from "node:crypto";
import type { MembershipStatus, Session } from "../types";
import { extForMime } from "../files";
import { statusToAccess, type AuthProvider } from "./types";
import { createAdminClient, createUserClient } from "./supabase-clients";

const GENERIC_SIGNUP_ERROR =
  "We couldn't create that account. If you already have one, try signing in.";

/**
 * Supabase-backed provider. NOTE: written against the Step-1 schema
 * (supabase/migrations/0001_init.sql) but not yet exercised against a live
 * project — see docs/HANDOVERS/LATEST_HANDOVER.md.
 */
export const supabaseAuth: AuthProvider = {
  async register(data) {
    const userClient = await createUserClient();
    const admin = createAdminClient();

    const { data: signUp, error } = await userClient.auth.signUp({
      email: data.email,
      password: data.password,
      options: { data: { full_name: data.fullName } },
    });
    if (error || !signUp.user) return { ok: false, error: GENERIC_SIGNUP_ERROR };

    // Supabase hides "already registered" by returning a user with no identities.
    // Don't write anything, and don't reveal that the email exists.
    if (signUp.user.identities?.length === 0) {
      return { ok: true, next: "/join/check-email" };
    }

    const userId = signUp.user.id;
    const path = `${userId}/${randomUUID()}.${extForMime(data.idFile.mime)}`;

    const rollback = async (message: string) => {
      await admin.storage.from("member-ids").remove([path]).catch(() => undefined);
      await admin.auth.admin.deleteUser(userId).catch(() => undefined);
      return { ok: false as const, error: message };
    };

    const up = await admin.storage
      .from("member-ids")
      .upload(path, data.idFile.bytes, { contentType: data.idFile.mime, upsert: false });
    if (up.error) return rollback("We couldn't store your ID document. Please try again.");

    const profile = await admin.from("profiles").insert({
      id: userId,
      full_name: data.fullName,
      email: data.email,
      phone: data.phone,
      date_of_birth: data.dateOfBirth,
    });
    if (profile.error) return rollback("We couldn't create your profile. Please try again.");

    const membership = await admin.from("memberships").insert({
      profile_id: userId,
      status: "pending_verification",
      delivery_suburb: data.suburb,
      delivery_city: data.city,
      zone: data.zone,
      agreement_version: data.agreementVersion,
      agreement_accepted_at: new Date().toISOString(),
      agreement_ip: data.clientIp,
      id_document_path: path,
      id_document_uploaded_at: new Date().toISOString(),
    });
    if (membership.error) return rollback("We couldn't create your membership. Please try again.");

    return { ok: true, next: signUp.session ? "/account?welcome=1" : "/join/check-email" };
  },

  async signIn(email, password) {
    const supabase = await createUserClient();
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, error: "Incorrect email or password." };
    const s = await supabaseAuth.getSession();
    return { ok: true, next: s.access === "member" ? "/menu" : "/account" };
  },

  async signOut() {
    const supabase = await createUserClient();
    await supabase.auth.signOut();
  },

  async getSession(): Promise<Session> {
    const supabase = await createUserClient();
    // getUser() re-validates the JWT with Supabase (getSession() alone trusts the cookie).
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return { access: "guest" };

    const { data: row } = await supabase
      .from("memberships")
      .select("status, delivery_city, delivery_suburb, profiles(full_name)")
      .eq("profile_id", auth.user.id)
      .maybeSingle();

    if (!row) return { access: "guest" };
    const status = row.status as MembershipStatus;
    const profiles = row.profiles as { full_name?: string } | { full_name?: string }[] | null;
    const fullName = Array.isArray(profiles) ? profiles[0]?.full_name : profiles?.full_name;
    return {
      access: statusToAccess(status),
      status,
      displayName: fullName?.split(" ")[0],
      deliveryCity: typeof row.delivery_city === "string" ? row.delivery_city : undefined,
      deliverySuburb: typeof row.delivery_suburb === "string" ? row.delivery_suburb : undefined,
    };
  },
};
