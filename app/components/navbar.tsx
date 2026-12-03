import { NavLink, Link, useLocation } from "react-router";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Logo } from "./logo";
import { ThemeToggle, ThemeSegmented } from "./theme-toggle";
import { LangSwitch } from "./lang-switch";
import { ButtonLink } from "./button";
import { useT } from "~/lib/i18n";
import { useRootData } from "~/lib/root-data";
import { cn } from "~/lib/cn";

const LINKS = [
  { to: "/", key: "nav.home", end: true },
  { to: "/product", key: "nav.product" },
  { to: "/pricing", key: "nav.pricing" },
  { to: "/status", key: "nav.status" },
  { to: "/faq", key: "nav.faq" },
] as const;

export function Navbar() {
  const t = useT();
  const { viewer } = useRootData();
  const location = useLocation();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [location.pathname]);

  // Mobile sheet: Escape closes, focus is trapped, scroll locked, focus returns to trigger.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const node = sheet.current;
    node?.querySelector<HTMLElement>("a,button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "Tab" && node) {
        const items = [...node.querySelectorAll<HTMLElement>("a,button")].filter((el) => !el.hasAttribute("disabled"));
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      menuButton.current?.focus();
    };
  }, [open]);

  const isStaff = viewer?.role === "admin" || viewer?.role === "support";
  const account = viewer
    ? { to: "/dashboard", label: t("nav.dashboard") }
    : { to: `/login?next=${encodeURIComponent(location.pathname)}`, label: t("nav.login") };

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-[10px] focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-fg">
        {t("nav.skip")}
      </a>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color,backdrop-filter] duration-300",
          scrolled || open ? "border-[var(--line)] bg-[var(--surface-strong)] backdrop-blur-xl backdrop-saturate-150" : "border-transparent",
        )}
      >
        <m.div
          initial={reduce ? false : { y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6"
        >
          <Link to="/" className="mr-auto rounded-lg py-1 pr-1" aria-label="MotionClient — home">
            <Logo />
          </Link>

          <nav aria-label={t("nav.primary")} className="hidden lg:block">
            <ul className="flex items-center gap-0.5">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <NavLink to={l.to} end={"end" in l} className="relative block px-3 py-2 text-sm text-muted transition-colors hover:text-fg aria-[current=page]:text-fg" prefetch="intent">
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <m.span
                            layoutId="nav-active"
                            className="absolute inset-x-3 -bottom-[13px] h-px bg-fg"
                            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 40 }}
                          />
                        )}
                        {t(l.key)}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-0.5">
            <LangSwitch className="hidden sm:block" />
            <ThemeToggle className="hidden sm:grid" />
            {isStaff && (
              <Link to="/admin" className="hidden px-3 py-2 text-sm text-muted transition-colors hover:text-fg md:block">{t("nav.admin")}</Link>
            )}
            <Link to={account.to} className="hidden px-3 py-2 text-sm text-muted transition-colors hover:text-fg sm:block">
              {account.label}
            </Link>
            <ButtonLink to="/pricing" size="sm" className="ml-1">
              {t("nav.buy")}
            </ButtonLink>
            <button
              ref={menuButton}
              type="button"
              className="ml-1 grid size-9 place-items-center rounded-[10px] text-fg hover:bg-[var(--accent-soft)] lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? t("nav.close") : t("nav.menu")}
              onClick={() => setOpen((v) => !v)}
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 8h16M4 16h16" />}
              </svg>
            </button>
          </div>
        </m.div>

        <AnimatePresence>
          {open && (
            <m.div
              id="mobile-menu"
              ref={sheet}
              role="dialog"
              aria-modal="true"
              aria-label={t("nav.menu")}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto max-w-6xl origin-top border-t border-[var(--line)] px-3 pb-4 pt-2 lg:hidden"
            >
              <nav aria-label={t("nav.primary")}>
                <ul className="grid">
                  {LINKS.map((l) => (
                    <li key={l.to}>
                      <NavLink
                        to={l.to}
                        end={"end" in l}
                        className="flex items-center justify-between rounded-xl px-4 py-3.5 text-lg text-muted transition-colors hover:bg-[var(--accent-soft)] hover:text-fg aria-[current=page]:text-fg"
                      >
                        {({ isActive }) => (
                          <>
                            {t(l.key)}
                            {isActive && <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />}
                          </>
                        )}
                      </NavLink>
                    </li>
                  ))}
                  {isStaff && (
                    <li>
                      <Link to="/admin" className="flex rounded-xl px-4 py-3.5 text-lg text-muted hover:bg-[var(--accent-soft)] hover:text-fg">{t("nav.admin")}</Link>
                    </li>
                  )}
                  <li>
                    <Link to={account.to} className="flex rounded-xl px-4 py-3.5 text-lg text-muted hover:bg-[var(--accent-soft)] hover:text-fg">
                      {account.label}
                    </Link>
                  </li>
                </ul>
              </nav>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t hairline px-1 pt-3">
                <ThemeSegmented />
                <LangSwitch />
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
}
