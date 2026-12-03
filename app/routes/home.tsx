import type { Route } from "./+types/home";
import { getSupabase } from "~/lib/supabase.server";
import { getLatestRelease, getPlans } from "~/lib/catalog.server";
import { getStatus } from "~/lib/status.server";
import { Hero, Features, Showcase, PricingSection, FaqPreview } from "~/components/sections";
import { translate } from "~/lib/i18n";
import { resolveLocale } from "~/lib/prefs";

export async function loader({ context, request }: Route.LoaderArgs) {
  const { supabase } = getSupabase(context);
  const [plans, release, status] = await Promise.all([getPlans(supabase), getLatestRelease(supabase), getStatus()]);
  const fromPrice = plans.state === "ready" && plans.data.length ? Math.min(...plans.data.map((p) => p.price_minor)) : null;
  return { plans, release, fromPrice, status: status.overall, description: translate(resolveLocale(request), "hero.lead") };
}

export const meta = ({ loaderData }: Route.MetaArgs) => [
  { title: "MotionClient" },
  { name: "description", content: loaderData?.description },
];

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <Hero status={loaderData.status} fromPrice={loaderData.fromPrice} />
      <Features />
      <Showcase release={loaderData.release} />
      <PricingSection plans={loaderData.plans} compact />
      <FaqPreview />
    </>
  );
}
