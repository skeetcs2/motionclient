import { createRequestHandler } from "react-router";
import { applySecurityHeaders, isSameOriginMutation, clientIp } from "../app/lib/security.server";

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

const AUTH_PATHS = new Set(["/login", "/register", "/forgot-password", "/reset-password"]);
const MUTATION = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Force HTTPS on the public hostname (workers.dev serves plain http too). Local dev stays on http.
    if (url.protocol === "http:" && !/^(localhost|127\.0\.0\.1|0\.0\.0\.0)$|\.e2b\.app$/.test(url.hostname)) {
      url.protocol = "https:";
      return new Response(null, { status: 308, headers: { Location: url.toString() } });
    }

    if (MUTATION.has(request.method)) {
      // CSRF: state-changing requests must come from our own pages.
      if (!isSameOriginMutation(request)) {
        return applySecurityHeaders(new Response("Forbidden", { status: 403 }), env);
      }
      // Abuse protection (Cloudflare Rate Limiting binding, per IP + route group).
      const path = url.pathname.replace(/\.data$/, "");
      const limiter = AUTH_PATHS.has(path) ? env.RL_AUTH : env.RL_MUTATE;
      const { success } = await limiter.limit({ key: `${clientIp(request)}:${AUTH_PATHS.has(path) ? path : "m"}` });
      if (!success) {
        return applySecurityHeaders(
          new Response("Too many requests", { status: 429, headers: { "Retry-After": "60" } }),
          env,
        );
      }
    }

    const response = await requestHandler(request);
    return applySecurityHeaders(response, env);
  },

  async scheduled(_controller, env, ctx) {
    if (!env.SUPABASE_SECRET_KEY) {
      console.warn("cron: SUPABASE_SECRET_KEY not set, maintenance skipped");
      return;
    }
    ctx.waitUntil(
      fetch(`${env.SUPABASE_URL}/rest/v1/rpc/run_maintenance`, {
        method: "POST",
        headers: { apikey: env.SUPABASE_SECRET_KEY, "Content-Type": "application/json" },
        body: "{}",
      }).then(async (r) => console.log("cron: maintenance", r.status, r.ok ? await r.text() : "")),
    );
  },
} satisfies ExportedHandler<Env>;
