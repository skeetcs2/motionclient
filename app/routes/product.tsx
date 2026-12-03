import type { Route } from "./+types/product";
import { getSupabase } from "~/lib/supabase.server";
import { getLatestRelease } from "~/lib/catalog.server";
import { Features, Showcase } from "~/components/sections";
import { PageHead } from "~/components/page-head";
import { ClientMockup } from "~/components/client-mockup";
import { Container } from "~/components/section";
import { ButtonLink } from "~/components/button";
import { useT } from "~/lib/i18n";

export async function loader({ context }: Route.LoaderArgs) {
  return { release: await getLatestRelease(getSupabase(context).supabase) };
}
export const meta = () => [{ title: "Product · MotionClient" }];

export default function Product({ loaderData }: Route.ComponentProps) {
  const t = useT();
  return (
    <>
      <PageHead kicker={t("hero.eyebrow")} title="MotionClient" lead={t("hero.lead")}>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink to="/pricing" size="lg">{t("hero.buy")}</ButtonLink>
        </div>
      </PageHead>
      <Container className="relative isolate">
        <div className="light-field !inset-x-0 !top-0 !h-full" aria-hidden="true"><span /><span /></div>
        <ClientMockup caption={t("hero.mockup")} className="mx-auto max-w-4xl" />
      </Container>
      <Features />
      <Showcase release={loaderData.release} />
    </>
  );
}
