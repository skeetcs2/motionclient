import { useId } from "react";
import { cn } from "~/lib/cn";

/** MotionClient mark: three slanted strokes — a motion trail resolving into an "M". */
export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7", className)}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent)" />
          <stop offset="1" stopColor="color-mix(in oklch, var(--accent) 55%, var(--fg))" />
        </linearGradient>
      </defs>
      <g strokeLinejoin="round">
        <path d="M4.5 25 10.6 7h3.6L8.1 25Z" fill="currentColor" opacity=".28" />
        <path d="M11.2 25 17.3 7h3.6l-6.1 18Z" fill="currentColor" opacity=".58" />
        <path d="M17.9 25 24 7h3.6l-6.1 18Z" fill={`url(#${id})`} />
      </g>
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-[-0.02em] text-fg", className)}>
      <LogoMark />
      <span className="text-[1.05rem]">
        Motion<span className="text-muted font-medium">Client</span>
      </span>
    </span>
  );
}
