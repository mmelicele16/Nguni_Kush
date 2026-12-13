/**
 * Single decision point for "may the local identity, simulation and mutation
 * surfaces run in this process?".
 *
 * - `next dev` (NODE_ENV=development): always yes. This is the normal local mode.
 * - A production build: no, unless the operator has deliberately opted in to a
 *   hosted CLIENT DEMO by setting NGUNI_KUSH_CLIENT_DEMO=enabled AND naming a
 *   persistent database: either a hosted libSQL database (NGUNI_KUSH_DB_URL plus
 *   NGUNI_KUSH_DB_AUTH_TOKEN) or a file on a persistent volume (NGUNI_KUSH_DB_PATH).
 * - Every other value fails closed (including unset, "true", "1", "ENABLED").
 *
 * The client demo is for clearly labelled, synthetic review only: no payment
 * processor, courier or real customer data is connected. It must never be
 * treated as production identity. See docs/CLIENT_DEMO_HOSTING.md.
 */
/** Mirrors resolveDatabaseTarget(): a configured URL always wins over a file path. */
function hasPersistentDatabase(): boolean {
  const url = process.env.NGUNI_KUSH_DB_URL?.trim();
  if (url) return /^(libsql|https|wss):\/\//i.test(url) && Boolean(process.env.NGUNI_KUSH_DB_AUTH_TOKEN);
  return Boolean(process.env.NGUNI_KUSH_DB_PATH) && process.env.NGUNI_KUSH_DB_PATH !== ":memory:";
}

export function isClientDemoRuntime(): boolean {
  return process.env.NODE_ENV === "production" && process.env.NGUNI_KUSH_CLIENT_DEMO === "enabled" && hasPersistentDatabase();
}

export function isLocalRuntimeEnabled(): boolean {
  return process.env.NODE_ENV === "development" || isClientDemoRuntime();
}
