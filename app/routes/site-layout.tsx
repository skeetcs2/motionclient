import { Outlet, useLocation } from "react-router";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { Navbar } from "~/components/navbar";
import { Footer } from "~/components/footer";
import { Particles } from "~/components/particles";

export default function SiteLayout() {
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  // Animate only top-level page changes, not dashboard sub-navigation.
  const key = pathname.startsWith("/dashboard") ? "/dashboard" : pathname.startsWith("/admin") ? "/admin" : pathname;
  return (
    <>
      <Particles />
      <Navbar />
      <AnimatePresence mode="wait" initial={false}>
        <m.main
          key={key}
          id="main"
          tabIndex={-1}
          className="outline-none"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <Outlet />
        </m.main>
      </AnimatePresence>
      <Footer />
    </>
  );
}
