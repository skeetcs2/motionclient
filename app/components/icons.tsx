import { m, useReducedMotion, type Variants } from "motion/react";
import type { ReactNode } from "react";

/**
 * Animated line icons (24×24, 1.5px stroke). They react to the nearest motion parent that sets
 * `initial="rest" animate="rest" whileHover="hover"` (see <HoverGroup>), so the whole row/card
 * triggers the animation, not just the 20px glyph. Static under prefers-reduced-motion.
 */

type IconProps = { className?: string };

const ease = [0.22, 1, 0.36, 1] as const;

function Svg({ className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {children}
    </svg>
  );
}

const pick = (off: boolean | null, v: Variants): Variants | undefined => (off ? undefined : v);

/** Wrap a hover target so nested animated icons play on hover/focus of the whole element. */
export function HoverGroup({ as = "div", className, children }: { as?: "div" | "li" | "span"; className?: string; children: ReactNode }) {
  const C = m[as];
  return (
    <C className={className} initial="rest" animate="rest" whileHover="hover" whileFocus="hover">
      {children}
    </C>
  );
}

/* ── Feature icons ───────────────────────────────────────────────────────── */

export function SprayIcon({ className }: IconProps) {
  const off = useReducedMotion();
  const ring = pick(off, { rest: { scale: 1 }, hover: { scale: [1, 0.82, 1], transition: { duration: 0.6, ease } } });
  const dot = pick(off, {
    rest: { x: 0, y: 0 },
    hover: { x: [0, 0.6, -0.8, 0.4, 0], y: [0, -1.6, -2.4, -3, 0], transition: { duration: 0.9, ease: "easeInOut" } },
  });
  return (
    <Svg className={className}>
      <m.circle cx="12" cy="12" r="7.5" variants={ring} style={{ originX: "50%", originY: "50%" }} />
      <path d="M12 2.5v3.5M12 18v3.5M2.5 12H6M18 12h3.5" />
      <m.circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none" variants={dot} />
    </Svg>
  );
}

export function EspIcon({ className }: IconProps) {
  const off = useReducedMotion();
  const c = (dx: number, dy: number) => pick(off, { rest: { x: 0, y: 0 }, hover: { x: dx, y: dy, transition: { duration: 0.35, ease } } });
  const tl = c(-1.2, -1.2), tr = c(1.2, -1.2), br = c(1.2, 1.2), bl = c(-1.2, 1.2);
  const body = pick(off, { rest: { opacity: 1 }, hover: { opacity: [1, 0.35, 1, 0.35, 1], transition: { duration: 0.8 } } });
  return (
    <Svg className={className}>
      <m.path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8" variants={tl} />
      <m.path d="M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8" variants={tr} />
      <m.path d="M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16" variants={br} />
      <m.path d="M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" variants={bl} />
      <m.g variants={body}>
        <circle cx="12" cy="9.5" r="2.2" />
        <path d="M8.2 16.5c.6-2 2-3.1 3.8-3.1s3.2 1.1 3.8 3.1" />
      </m.g>
    </Svg>
  );
}

export function MacrosIcon({ className }: IconProps) {
  const off = useReducedMotion();
  const key = (i: number) =>
    pick(off, { rest: { opacity: 1, y: 0 }, hover: { opacity: [1, 0.2, 1], y: [0, 0.8, 0], transition: { duration: 0.32, delay: i * 0.09 } } });
  const k0 = key(0), k1 = key(1), k2 = key(2), k3 = key(3), bar = key(4);
  return (
    <Svg className={className}>
      <rect x="3" y="6" width="18" height="12" rx="2.5" />
      <m.path d="M7 10h.01" variants={k0} strokeWidth="2" />
      <m.path d="M10.5 10h.01" variants={k1} strokeWidth="2" />
      <m.path d="M14 10h.01" variants={k2} strokeWidth="2" />
      <m.path d="M17 10h.01" variants={k3} strokeWidth="2" />
      <m.path d="M8 14h8" variants={bar} />
    </Svg>
  );
}

export function AdminIcon({ className }: IconProps) {
  const off = useReducedMotion();
  const check = pick(off, { rest: { pathLength: 1 }, hover: { pathLength: [0, 1], transition: { duration: 0.45, ease } } });
  const shield = pick(off, { rest: { rotate: 0 }, hover: { rotate: [0, -6, 5, 0], transition: { duration: 0.5 } } });
  return (
    <Svg className={className}>
      <m.path d="M12 3 5 6v5.5c0 4.2 3 7.6 7 9.5 4-1.9 7-5.3 7-9.5V6l-7-3Z" variants={shield} style={{ originX: "50%", originY: "50%" }} />
      <m.path d="m9.2 12.2 2 2 3.8-4" variants={check} />
    </Svg>
  );
}

export const featureIcons = { spray: SprayIcon, esp: EspIcon, macros: MacrosIcon, admin: AdminIcon } as const;
export type FeatureIconName = keyof typeof featureIcons;

/* ── UI icons ────────────────────────────────────────────────────────────── */

export function ArrowRightIcon({ className }: IconProps) {
  const off = useReducedMotion();
  const v = pick(off, { rest: { x: 0 }, hover: { x: 3, transition: { duration: 0.25, ease } } });
  return (
    <Svg className={className}>
      <m.g variants={v}>
        <path d="M5 12h13M13 6l6 6-6 6" />
      </m.g>
    </Svg>
  );
}

export function ArrowUpRightIcon({ className }: IconProps) {
  const off = useReducedMotion();
  const v = pick(off, { rest: { x: 0, y: 0 }, hover: { x: 2, y: -2, transition: { duration: 0.25, ease } } });
  return (
    <Svg className={className}>
      <m.g variants={v}>
        <path d="M7 17 17 7M8 7h9v9" />
      </m.g>
    </Svg>
  );
}

export function ClockIcon({ className }: IconProps) {
  const off = useReducedMotion();
  const hand = pick(off, { rest: { rotate: 0 }, hover: { rotate: 360, transition: { duration: 0.9, ease } } });
  return (
    <Svg className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <m.path d="M12 7.5V12l3 2" variants={hand} style={{ originX: "12px", originY: "12px" }} />
    </Svg>
  );
}

export function GiftIcon({ className }: IconProps) {
  const off = useReducedMotion();
  const lid = pick(off, { rest: { y: 0, rotate: 0 }, hover: { y: -2.2, rotate: -6, transition: { type: "spring", stiffness: 420, damping: 14 } } });
  return (
    <Svg className={className}>
      <path d="M5 11.5h14V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19v-7.5ZM12 11.5v9" />
      <m.g variants={lid} style={{ originX: "4px", originY: "11px" }}>
        <rect x="3.5" y="8" width="17" height="3.5" rx="1" />
        <path d="M12 8c-1.2-2.8-4.6-3.6-5-1.6C6.6 8 9.5 8 12 8Zm0 0c1.2-2.8 4.6-3.6 5-1.6.4 1.6-2.5 1.6-5 1.6Z" />
      </m.g>
    </Svg>
  );
}

export function PulseIcon({ className }: IconProps) {
  const off = useReducedMotion();
  const line = pick(off, { rest: { pathLength: 1, opacity: 1 }, hover: { pathLength: [0, 1], transition: { duration: 0.7, ease } } });
  return (
    <Svg className={className}>
      <m.path d="M3 12h4l2-5 4 10 2-5h6" variants={line} />
    </Svg>
  );
}

export function DownloadIcon({ className }: IconProps) {
  const off = useReducedMotion();
  const v = pick(off, { rest: { y: 0 }, hover: { y: [0, 2.5, 0], transition: { duration: 0.5, ease } } });
  return (
    <Svg className={className}>
      <m.g variants={v}><path d="M12 4v11M7 10.5l5 5 5-5" /></m.g>
      <path d="M5 19.5h14" />
    </Svg>
  );
}

export function ShieldIcon({ className }: IconProps) {
  return <AdminIcon className={className} />;
}
