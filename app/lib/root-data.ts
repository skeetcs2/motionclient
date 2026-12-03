import { useRouteLoaderData } from "react-router";
import type { Locale, ThemePref } from "./prefs";

export type RootData = {
  locale: Locale;
  theme: ThemePref;
  viewer: { username: string; avatarUrl: string | null; role: "user" | "support" | "admin"; email: string } | null;
};
export const useRootData = () => useRouteLoaderData("root") as RootData;
