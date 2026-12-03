/** Server-only secret (sb_secret_...). Optional until the owner sets it via `wrangler secret put`. */
interface Env {
  SUPABASE_SECRET_KEY?: string;
}
declare namespace Cloudflare {
  interface Env {
    SUPABASE_SECRET_KEY?: string;
  }
}
