import { faq } from "~/content/product";
import { PageHead } from "~/components/page-head";
import { Container } from "~/components/section";
import { Accordion } from "~/components/accordion";
import { useLocale, useT } from "~/lib/i18n";

export const meta = () => [{ title: "FAQ · MotionClient" }];

export default function Faq() {
  const t = useT();
  const locale = useLocale();
  return (
    <>
      <PageHead kicker={t("faq.kicker")} title={t("faq.title")}>
        <nav aria-label={t("faq.kicker")} className="mt-8 flex flex-wrap gap-2">
          {faq.map((g) => (
            <a key={g.id} href={`#${g.id}`} className="glass glass-thin rounded-full px-4 py-2 text-sm text-muted transition-colors hover:text-fg">
              <span className="relative z-[2]">{g.title[locale]}</span>
            </a>
          ))}
        </nav>
      </PageHead>
      <Container className="grid gap-16">
        {faq.map((g) => (
          <section key={g.id} id={g.id} aria-labelledby={`${g.id}-h`} className="grid gap-6 lg:grid-cols-[0.6fr_1.4fr] lg:gap-16">
            <h2 id={`${g.id}-h`} className="text-xl font-semibold lg:pt-5">{g.title[locale]}</h2>
            <Accordion items={g.items.map((i) => ({ q: i.q[locale], a: i.a[locale] }))} />
          </section>
        ))}
      </Container>
    </>
  );
}
