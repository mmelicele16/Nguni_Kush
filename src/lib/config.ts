/** "mock" = local dev auth (no Supabase). "supabase" = real backend. */
export const DATA_SOURCE: "mock" | "supabase" =
  process.env.NEXT_PUBLIC_DATA_SOURCE === "supabase" ? "supabase" : "mock";

export const IS_PROD = process.env.NODE_ENV === "production";

/**
 * Mock auth stores users in a local JSON file and has a self-approve dev
 * button. It must NEVER run in production: it is hard-disabled there.
 */
export const MOCK_AUTH_ALLOWED = DATA_SOURCE === "mock" && !IS_PROD;
