import { data } from "react-router";
import { NotFound } from "~/components/not-found";
import { translate } from "~/lib/i18n";
import { resolveLocale } from "~/lib/prefs";
import type { Route } from "./+types/not-found";

export const loader = ({ request }: Route.LoaderArgs) => {
  return data({ title: translate(resolveLocale(request), "nf.title") }, { status: 404 });
};
export const meta = ({ loaderData }: Route.MetaArgs) => [{ title: `404 · ${loaderData?.title ?? "Not found"} · MotionClient` }, { name: "robots", content: "noindex" }];
export default function Splat() {
  return <NotFound />;
}
