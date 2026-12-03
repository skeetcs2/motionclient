import { Link } from "react-router";
import { Logo } from "./logo";
import { useT } from "~/lib/i18n";
import { socials } from "~/content/product";

export function Footer() {
  const t = useT();
  const product = [
    { to: "/", label: t("nav.home") },
    { to: "/product", label: t("nav.product") },
    { to: "/pricing", label: t("nav.pricing") },
    { to: "/status", label: t("nav.status") },
    { to: "/faq", label: t("nav.faq") },
  ];
  const company = [
    { to: "/support", label: t("footer.support") },
    { to: "/legal/terms", label: t("footer.terms") },
    { to: "/legal/privacy", label: t("footer.privacy") },
    { to: "/legal/refund", label: t("footer.refund") },
  ];
  return (
    <footer className="relative mt-32 border-t hairline">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-sm text-muted">{t("footer.tagline")}</p>
          <p className="mt-6 text-xs leading-relaxed text-subtle">{t("footer.disclaimer")}</p>
        </div>
        <FooterCol title={t("footer.product")} links={product} />
        <FooterCol title={t("footer.company")} links={company} />
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t hairline px-5 py-6 text-xs text-subtle sm:px-8">
        <p>© {new Date().getFullYear()} MotionClient</p>
        {socials.length > 0 && (
          <ul className="flex gap-4">
            {socials.map((s) => (
              <li key={s.href}>
                <a href={s.href} rel="noopener noreferrer" target="_blank" className="hover:text-fg">{s.label}</a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="kicker">{title}</h2>
      <ul className="mt-4 grid gap-2.5">
        {links.map((l) => (
          <li key={l.to}>
            <Link to={l.to} className="text-sm text-muted transition-colors hover:text-fg">{l.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
