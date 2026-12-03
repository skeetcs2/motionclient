import { data } from "react-router";
import type { Route } from "./+types/legal";
import { legal } from "~/content/product";
import { PageHead } from "~/components/page-head";
import { Container } from "~/components/section";
import { ButtonLink } from "~/components/button";
import { useLocale, useT, type MessageKey } from "~/lib/i18n";

const DOCS = {
  terms: { title: "footer.terms" },
  privacy: { title: "footer.privacy" },
  refund: { title: "footer.refund" },
} as const;

export function loader({ params }: Route.LoaderArgs) {
  if (!(params.doc in DOCS)) throw data(null, { status: 404 });
  return { doc: params.doc as keyof typeof DOCS };
}
export const meta = ({ loaderData }: Route.MetaArgs) => [{ title: `${loaderData?.doc ?? "Legal"} · MotionClient` }];

export default function Legal({ loaderData }: Route.ComponentProps) {
  const t = useT();
  const locale = useLocale();
  const doc = DOCS[loaderData.doc];
  const text = legal[loaderData.doc]?.[locale];
  return (
    <>
      <PageHead title={t(doc.title as MessageKey)} />
      <Container>
        {text ? (
          <article className="max-w-[68ch] space-y-5 leading-relaxed text-muted">
            {text.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
          </article>
        ) : (
          <div className="ticks max-w-2xl border p-6 hairline sm:p-8">
            <p className="kicker">{t("legal.draft")}</p>
            <p className="mt-4 leading-relaxed text-muted">{t("legal.draftBody")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to="/support" variant="glass" size="sm">{t("footer.support")}</ButtonLink>
              <ButtonLink to="/" variant="ghost" size="sm">{t("legal.back")}</ButtonLink>
            </div>
          </div>
        )}
      </Container>
    </>
  );
}
