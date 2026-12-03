/** HTTP hardening shared by the Worker entry and the HTML renderer. */

export function clientIp(request: Request): string {
  return request.headers.get("cf-connecting-ip") ?? request.headers.get("x-real-ip") ?? "local";
}

/** Accept a mutation only if the browser says it came from this origin. */
export function isSameOriginMutation(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = request.headers.get("origin");
  if (!origin) return site === "same-origin";
  let originHost: string;
  try { originHost = new URL(origin).host; } catch { return false; }
  const hosts = [request.headers.get("x-forwarded-host"), request.headers.get("host"), new URL(request.url).host];
  return hosts.some((h) => h && h === originHost);
}

export function frameAncestors(env: Env): string {
  const raw = String(env.FRAME_ANCESTORS ?? "").trim();
  if (!raw) return "'none'";
  return raw.split(",").map((s) => s.trim()).filter(Boolean).join(" ");
}

export function buildCsp(nonce: string, env: Env, https = true): string {
  const supabase = new URL(env.SUPABASE_URL).origin;
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabase}`,
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors(env)}`,
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export function applySecurityHeaders(response: Response, env: Env): Response {
  const res = new Response(response.body, response);
  const h = res.headers;
  h.set("X-Content-Type-Options", "nosniff");
  h.set("Referrer-Policy", "strict-origin-when-cross-origin");
  h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  h.set("Cross-Origin-Opener-Policy", "same-origin");
  h.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  if (frameAncestors(env) === "'none'") h.set("X-Frame-Options", "DENY");
  // Anything personalised must never be cached by shared caches.
  if (h.has("Set-Cookie") && !h.has("Cache-Control")) h.set("Cache-Control", "private, no-store");
  return res;
}
