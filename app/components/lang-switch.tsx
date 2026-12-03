import { Form, useLocation } from "react-router";
import { useLocale, useT } from "~/lib/i18n";
import { cn } from "~/lib/cn";

/** Works without JS (plain POST → cookie → redirect back). */
export function LangSwitch({ className }: { className?: string }) {
  const locale = useLocale();
  const t = useT();
  const loc = useLocation();
  const next = locale === "ru" ? "en" : "ru";
  return (
    <Form method="post" action="/prefs" className={className} preventScrollReset>
      <input type="hidden" name="lang" value={next} />
      <input type="hidden" name="next" value={loc.pathname + loc.search} />
      <button
        type="submit"
        className={cn("h-9 rounded-full px-2.5 text-xs font-semibold tracking-wider text-muted transition-colors hover:bg-[var(--accent-soft)] hover:text-fg")}
        aria-label={`${t("lang.label")}: ${next === "en" ? "English" : "Русский"}`}
        lang={next}
      >
        {next.toUpperCase()}
      </button>
    </Form>
  );
}
