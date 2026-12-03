import type { Route } from "./+types/status";
import { getStatus } from "~/lib/status.server";
import { PageHead } from "~/components/page-head";
import { Container } from "~/components/section";
import { StatusDot, StatusLabel } from "~/components/status-badge";
import { formatDate, useLocale, useT } from "~/lib/i18n";
import { cn } from "~/lib/cn";

export async function loader() {
  return { report: await getStatus() };
}
export const meta = () => [{ title: "Status · MotionClient" }];

export default function Status({ loaderData }: Route.ComponentProps) {
  const t = useT();
  const locale = useLocale();
  const { report } = loaderData;
  return (
    <>
      <PageHead kicker={t("nav.status")} title={t("status.title")} lead={t("status.lead")} />
      <Container className="grid gap-10">
        <div className="glass glass-lens flex flex-wrap items-center justify-between gap-4 rounded-[24px] p-6 sm:p-8">
          <div className="relative z-[2]">
            <p className="text-sm text-subtle">{t("status.overall")}</p>
            <p className="mt-2 flex items-center gap-3 text-2xl font-semibold tracking-tight">
              <StatusDot level={report.overall} pulse className="size-3" />
              {t(`status.level.${report.overall}`)}
            </p>
          </div>
          <p className="relative z-[2] text-sm text-subtle tabular">
            {t("status.checked")}: <time dateTime={report.checkedAt}>{formatDate(report.checkedAt, locale, true)}</time>
          </p>
        </div>

        <ul className="divide-y divide-[var(--line)] rounded-[24px] border hairline">
          {report.components.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-4 sm:px-7">
              <div>
                <p className="font-medium">{t(`status.c.${c.id}`)}</p>
                {c.detail && <p className="mt-0.5 text-sm text-subtle">{t(`status.d.${c.detail}`)}</p>}
              </div>
              <div className="flex items-center gap-4 text-sm">
                {c.latencyMs !== undefined && c.level !== "unknown" && <span className="text-subtle tabular">{t("status.latency", { ms: c.latencyMs })}</span>}
                <StatusLabel level={c.level} className={cn(c.level === "unknown" ? "text-muted" : "text-fg")} />
              </div>
            </li>
          ))}
        </ul>

        <section aria-labelledby="incidents-h">
          <h2 id="incidents-h" className="text-xl font-semibold">{t("status.incidents")}</h2>
          {report.incidents === null ? (
            <p className="mt-4 text-sm text-muted">{t("status.incidentsUnavailable")}</p>
          ) : report.incidents.length === 0 ? (
            <p className="mt-4 text-sm text-muted">{t("status.noIncidents")}</p>
          ) : (
            <ol className="mt-5 grid gap-3">
              {report.incidents.map((i) => (
                <li key={i.id} className="etched rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-medium">{i.title}</h3>
                    <span className="text-xs text-subtle">
                      {i.severity === "maintenance" ? t("status.maintenance") : i.resolved_at ? t("status.resolved") : t("status.ongoing")}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-subtle tabular">
                    {formatDate(i.starts_at, locale, true)}
                    {i.resolved_at && ` — ${formatDate(i.resolved_at, locale, true)}`}
                  </p>
                  {i.body && <p className="mt-3 whitespace-pre-line text-sm text-muted">{i.body}</p>}
                </li>
              ))}
            </ol>
          )}
        </section>
      </Container>
    </>
  );
}
