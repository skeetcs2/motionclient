export const LOCALES = ["ru", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export type ThemePref = "light" | "dark" | "system";

export const LANG_COOKIE = "mc_lang";
export const THEME_COOKIE = "mc_theme";

function readCookie(header: string | null, name: string) {
  const m = header?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : undefined;
}

export function resolveLocale(request: Request): Locale {
  const fromCookie = readCookie(request.headers.get("Cookie"), LANG_COOKIE);
  if (fromCookie === "ru" || fromCookie === "en") return fromCookie;
  const accept = request.headers.get("Accept-Language") ?? "";
  return /^\s*en\b/i.test(accept) ? "en" : "ru";
}

export function resolveTheme(request: Request): ThemePref {
  const v = readCookie(request.headers.get("Cookie"), THEME_COOKIE);
  return v === "light" || v === "dark" ? v : "system";
}
