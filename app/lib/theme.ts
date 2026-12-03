import { useCallback, useEffect, useState } from "react";
import { useRouteLoaderData } from "react-router";
import { THEME_COOKIE, type ThemePref } from "./prefs";

/** Runs in <head> before first paint → no theme flash. Keep in sync with applyTheme(). */
export const themeBootScript = `(()=>{try{var d=document.documentElement,p=d.dataset.themePref;if(p!=="light"&&p!=="dark"){p=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}d.dataset.theme=p}catch(e){}})()`;

function systemTheme(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(pref: ThemePref) {
  const root = document.documentElement;
  root.classList.add("theme-transition");
  root.dataset.themePref = pref;
  root.dataset.theme = pref === "system" ? systemTheme() : pref;
  window.setTimeout(() => root.classList.remove("theme-transition"), 320);
  const maxAge = pref === "system" ? 0 : 60 * 60 * 24 * 365;
  document.cookie = `${THEME_COOKIE}=${pref};path=/;max-age=${maxAge};samesite=lax${location.protocol === "https:" ? ";secure" : ""}`;
}

export function useTheme() {
  const root = useRouteLoaderData("root") as { theme?: ThemePref } | undefined;
  const [pref, setPref] = useState<ThemePref>(root?.theme ?? "system");
  const [resolved, setResolved] = useState<"light" | "dark">("dark");

  useEffect(() => {
    setResolved((document.documentElement.dataset.theme as "light" | "dark") ?? "dark");
    if (pref !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      document.documentElement.dataset.theme = systemTheme();
      setResolved(systemTheme());
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref]);

  const set = useCallback((next: ThemePref) => {
    applyTheme(next);
    setPref(next);
    setResolved(next === "system" ? systemTheme() : next);
  }, []);

  return { pref, resolved, set };
}
