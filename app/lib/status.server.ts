import { env } from "cloudflare:workers";

export type Level = "operational" | "degraded" | "partial_outage" | "major_outage" | "maintenance" | "unknown";
export type ComponentId = "website" | "auth" | "api" | "database" | "launcher" | "payments";
export type ComponentStatus = { id: ComponentId; level: Level; latencyMs?: number; detail?: "notMonitored" | "notPublished" | "manual" | "schemaMissing" };
export type Incident = { id: string; title: string; body: string; severity: Level; components: string[]; starts_at: string; resolved_at: string | null };
export type StatusReport = {
  checkedAt: string; overall: Level; components: ComponentStatus[];
  incidents: Incident[] | null; // null = table missing
};

const RANK: Level[] = ["operational", "maintenance", "degraded", "partial_outage", "major_outage"];
const worst = (levels: Level[]) =>
  levels.filter((l) => l !== "unknown").reduce<Level>((a, b) => (RANK.indexOf(b) > RANK.indexOf(a) ? b : a), "operational");

async function timed(url: string, init?: RequestInit) {
  const started = Date.now();
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(4000) });
    return { res, ms: Date.now() - started };
  } catch {
    return { res: null, ms: Date.now() - started };
  }
}

const levelFor = (ok: boolean, ms: number): Level => (!ok ? "major_outage" : ms > 2000 ? "degraded" : "operational");

async function runChecks(): Promise<StatusReport> {
  const headers = { apikey: env.SUPABASE_PUBLISHABLE_KEY };
  const [auth, db, incidentsRes] = await Promise.all([
    timed(`${env.SUPABASE_URL}/auth/v1/health`, { headers }),
    timed(`${env.SUPABASE_URL}/rest/v1/products?select=id&limit=1`, { headers }),
    timed(`${env.SUPABASE_URL}/rest/v1/status_incidents?select=id,title,body,severity,components,starts_at,resolved_at&order=starts_at.desc&limit=20`, { headers }),
  ]);

  // Data API is "up" if it answered at all with a PostgREST response (even "table not found").
  let schemaMissing = false;
  if (db.res && db.res.status === 404) {
    const body = (await db.res.clone().json().catch(() => null)) as { code?: string } | null;
    schemaMissing = body?.code === "PGRST205";
  }
  const apiUp = !!db.res && (db.res.ok || schemaMissing);

  const components: ComponentStatus[] = [
    { id: "website", level: "operational" }, // this response is being rendered by the site itself
    { id: "auth", level: levelFor(!!auth.res?.ok, auth.ms), latencyMs: auth.ms },
    { id: "api", level: levelFor(apiUp, db.ms), latencyMs: db.ms },
    schemaMissing
      ? { id: "database", level: "unknown", detail: "schemaMissing" }
      : { id: "database", level: levelFor(!!db.res?.ok, db.ms), latencyMs: db.ms },
    { id: "launcher", level: "unknown", detail: "notPublished" },
    { id: "payments", level: "unknown", detail: "manual" },
  ];

  let incidents: Incident[] | null = null;
  if (incidentsRes.res?.ok) incidents = (await incidentsRes.res.json()) as Incident[];

  // Ongoing incidents / maintenance override the automated result for affected components.
  for (const inc of incidents ?? []) {
    if (inc.resolved_at || new Date(inc.starts_at) > new Date()) continue;
    for (const c of components) {
      if (inc.components.includes(c.id) && RANK.indexOf(inc.severity) > RANK.indexOf(c.level)) c.level = inc.severity;
    }
  }

  const checked = components.filter((c) => c.level !== "unknown");
  return {
    checkedAt: new Date().toISOString(),
    overall: checked.length ? worst(checked.map((c) => c.level)) : "unknown",
    components,
    incidents,
  };
}

/** Cached for 60 s per colo via the Workers Cache API so the page can't be used to hammer upstreams. */
export async function getStatus(): Promise<StatusReport> {
  const key = new Request("https://status.cache.motionclient.internal/v1");
  const cache = typeof caches !== "undefined" ? (caches as unknown as { default: Cache }).default : null;
  const hit = await cache?.match(key).catch(() => undefined);
  if (hit) return (await hit.json()) as StatusReport;
  const report = await runChecks();
  await cache?.put(key, new Response(JSON.stringify(report), { headers: { "Cache-Control": "max-age=60", "Content-Type": "application/json" } })).catch(() => {});
  return report;
}
