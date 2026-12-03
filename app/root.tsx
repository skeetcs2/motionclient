import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration, useRouteLoaderData } from "react-router";
import { LazyMotion, MotionConfig } from "motion/react";
import type { Route } from "./+types/root";
import "./app.css";
import { supabaseMiddleware, getSupabase } from "./lib/supabase.server";
import { resolveLocale, resolveTheme } from "./lib/prefs";
import { themeBootScript } from "./lib/theme";
import { useNonce } from "./lib/nonce";
import type { RootData } from "./lib/root-data";
import { translate } from "./lib/i18n";
import { NotFound } from "./components/not-found";

const loadFeatures = () => import("./components/motion-features").then((r) => r.default);

export const middleware: Route.MiddlewareFunction[] = [supabaseMiddleware];

export async function loader({ request, context }: Route.LoaderArgs): Promise<RootData> {
  const { viewer } = getSupabase(context);
  return {
    locale: resolveLocale(request),
    theme: resolveTheme(request),
    viewer: viewer
      ? {
          username: viewer.profile?.username ?? viewer.user.email.split("@")[0],
          avatarUrl: viewer.profile?.avatar_url ?? null,
          role: viewer.profile?.role ?? "user",
          email: viewer.user.email,
        }
      : null,
  };
}

export const links: Route.LinksFunction = () => [
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const data = useRouteLoaderData("root") as RootData | undefined;
  const nonce = useNonce();
  const locale = data?.locale ?? "ru";
  const pref = data?.theme ?? "system";
  return (
    <html
      lang={locale}
      data-theme-pref={pref}
      data-theme={pref === "system" ? undefined : pref}
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="color-scheme" content="dark light" />
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <Meta />
        <Links />
        <noscript>
          <style>{`[style*="opacity:0"]{opacity:1!important;transform:none!important}`}</style>
        </noscript>
      </head>
      <body className="min-h-dvh bg-bg text-fg">
        {children}
        <div className="grain" aria-hidden="true" />
        <ScrollRestoration nonce={nonce} />
        <Scripts nonce={nonce} />
      </body>
    </html>
  );
}

export default function App() {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user">
        <Outlet />
      </MotionConfig>
    </LazyMotion>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const data = useRouteLoaderData("root") as RootData | undefined;
  const locale = data?.locale ?? "ru";
  return (
    <LazyMotion features={loadFeatures} strict>
      {isRouteErrorResponse(error) && error.status === 404 ? (
        <NotFound />
      ) : (
        <main id="main" className="mx-auto grid min-h-dvh max-w-lg place-content-center gap-4 px-6 text-center">
          <h1 className="text-3xl font-semibold">{translate(locale, "error.title")}</h1>
          <p className="text-muted">{translate(locale, "error.body")}</p>
          {import.meta.env.DEV && error instanceof Error && (
            <pre className="etched overflow-x-auto rounded-xl p-4 text-left text-xs">{error.stack}</pre>
          )}
          <a href="/" className="mx-auto mt-2 text-accent underline-offset-4 hover:underline">{translate(locale, "nf.home")}</a>
        </main>
      )}
    </LazyMotion>
  );
}
