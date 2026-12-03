import { useTheme } from "~/lib/theme";
import { useT } from "~/lib/i18n";
import type { ThemePref } from "~/lib/prefs";
import { cn } from "~/lib/cn";

const Sun = () => (
  <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
  </svg>
);
const Moon = () => (
  <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
  </svg>
);
const Monitor = () => (
  <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="12.5" rx="2.5" /><path d="M9 20h6M12 16.5V20" />
  </svg>
);

/** Compact navbar toggle: flips between light and dark. */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolved, set } = useTheme();
  const t = useT();
  const next = resolved === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => set(next)}
      className={cn("grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-[var(--accent-soft)] hover:text-fg", className)}
      aria-label={`${t("theme.label")}: ${t(next === "dark" ? "theme.dark" : "theme.light")}`}
      title={t("theme.label")}
    >
      <span className="hidden dark:block"><Sun /></span>
      <span className="block dark:hidden"><Moon /></span>
    </button>
  );
}

/** Full three-way control (settings page / mobile menu). */
export function ThemeSegmented({ className }: { className?: string }) {
  const { pref, set } = useTheme();
  const t = useT();
  const options: { v: ThemePref; label: string; icon: React.ReactNode }[] = [
    { v: "light", label: t("theme.light"), icon: <Sun /> },
    { v: "dark", label: t("theme.dark"), icon: <Moon /> },
    { v: "system", label: t("theme.system"), icon: <Monitor /> },
  ];
  return (
    <div role="radiogroup" aria-label={t("theme.label")} className={cn("etched inline-flex rounded-full p-1", className)}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={pref === o.v}
          onClick={() => set(o.v)}
          className={cn(
            "flex h-9 items-center gap-2 rounded-full px-3.5 text-sm transition-colors",
            pref === o.v ? "glass glass-strong text-fg" : "text-muted hover:text-fg",
          )}
        >
          {o.icon}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}
