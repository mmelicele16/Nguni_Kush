import "server-only";
import { connection } from "next/server";
import { auth } from "./auth";
import type { Session } from "./types";

/**
 * Resolve the current visitor's access level. SERVER-SIDE ONLY.
 *
 * Gating decisions (prices, cart, member catalogue) MUST be made from this
 * value on the server — never from client state — so a guest never receives
 * member data in the HTML payload. Supabase RLS enforces the same rule at the
 * database as a second layer.
 */
export async function getSession(): Promise<Session> {
  // Per-request data: opt the calling page into dynamic rendering. This MUST sit
  // outside the try/catch below, otherwise the catch would swallow Next's
  // "dynamic" signal and the page would be prerendered as a guest page at build.
  await connection();
  try {
    return await auth.getSession();
  } catch (err) {
    // Fail closed: any auth/backend error means "guest", never "member".
    console.error("getSession failed:", err);
    return { access: "guest" };
  }
}
