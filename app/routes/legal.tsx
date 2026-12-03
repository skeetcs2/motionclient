import { data } from "react-router";
import type { Route } from "./+types/legal";
import { legal } from "~/content/product";
import { PageHead } from "~/components/page-head";
import { Container } from "~/components/section";
import { ButtonLink } from "~/components/button";
import { useLocale, useT, type MessageKey } from "~/lib/i18n";

const DOCS = {
  terms: { title: "footer.terms", needs: { ru: ["Юридическое лицо или ИП, реквизиты и контакт", "Описание услуги и порядок предоставления доступа", "Условия бессрочного тарифа", "Ограничения ответственности и правила использования", "Порядок изменения условий и применимое право"], en: ["Legal entity / sole proprietor details and contact", "Service description and how access is provided", "Lifetime plan terms", "Liability limits and acceptable use", "How terms change and governing law"] } },
  privacy: { title: "footer.privacy", needs: { ru: ["Оператор персональных данных и контакт", "Какие данные собираются (email, IP, история заказов) и зачем", "Обработчики: Supabase, Cloudflare, FunPay", "Сроки хранения и порядок удаления аккаунта", "Права пользователя"], en: ["Data controller and contact", "What is collected (email, IP, order history) and why", "Processors: Supabase, Cloudflare, FunPay", "Retention and account deletion", "User rights"] } },
  refund: { title: "footer.refund", needs: { ru: ["Когда возврат возможен и когда нет", "Сроки и способ возврата (через FunPay / иначе)", "Как подать запрос"], en: ["When refunds are and aren't possible", "Timing and method (via FunPay / other)", "How to request one"] } },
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
          <div className="max-w-2xl rounded-[24px] border border-dashed border-[var(--line-strong)] p-6 sm:p-8">
            <p className="inline-flex rounded-full bg-warn/15 px-3 py-1 text-xs font-medium text-warn">{t("legal.draft")}</p>
            <p className="mt-4 leading-relaxed text-muted">{t("legal.draftBody")}</p>
            <p className="mt-6 text-sm font-medium">{t("legal.ownerMustProvide")}</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
              {doc.needs[locale].map((n) => <li key={n}>{n}</li>)}
            </ul>
            <ButtonLink to="/" variant="ghost" size="sm" className="mt-8 -ml-3">{t("legal.back")}</ButtonLink>
          </div>
        )}
      </Container>
    </>
  );
}
