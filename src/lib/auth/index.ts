import "server-only";
import { DATA_SOURCE } from "../config";
import type { AuthProvider } from "./types";
import { mockAuth } from "./mock";

/**
 * Pick the backend once. The Supabase module is imported lazily so mock-mode
 * development works without any Supabase env vars.
 */
async function provider(): Promise<AuthProvider> {
  if (DATA_SOURCE === "supabase") return (await import("./supabase")).supabaseAuth;
  return mockAuth;
}

export const auth: AuthProvider = {
  register: async (d) => (await provider()).register(d),
  signIn: async (e, p) => (await provider()).signIn(e, p),
  signOut: async () => (await provider()).signOut(),
  getSession: async () => (await provider()).getSession(),
};
