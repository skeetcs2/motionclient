import { PageHead } from "~/components/page-head";
import { ButtonLink } from "~/components/button";
import { useT } from "~/lib/i18n";
import { useRootData } from "~/lib/root-data";

export const meta = () => [{ title: "Support · MotionClient" }];

export default function Support() {
  const t = useT();
  const { viewer } = useRootData();
  return (
    <PageHead kicker={t("footer.support")} title={t("support.title")} lead={t("support.lead")}>
      <div className="mt-8">
        {viewer ? (
          <ButtonLink to="/dashboard/support" size="lg">{t("support.open")}</ButtonLink>
        ) : (
          <ButtonLink to="/login?next=/dashboard/support" size="lg">{t("support.loginFirst")}</ButtonLink>
        )}
      </div>
    </PageHead>
  );
}
