export function developmentFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase();
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return fetch(input, init);
  const csrf = typeof document === "undefined" ? "" : document.cookie.split(";").map((part)=>part.trim()).find((part)=>part.startsWith("nguni_dev_csrf="))?.slice("nguni_dev_csrf=".length) ?? "";
  const headers = new Headers(init.headers); if (csrf) headers.set("X-CSRF-Token", decodeURIComponent(csrf));
  return fetch(input, { ...init, headers });
}
