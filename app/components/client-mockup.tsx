import { features, pendingFeatureCount } from "~/content/product";
import { FeatureIcon } from "./feature-icon";
import { LogoMark } from "./logo";
import { cn } from "~/lib/cn";

/**
 * PLACEHOLDER illustration of the product UI (purely decorative, aria-hidden).
 * Replace with a real screenshot: <img src="/screens/client.webp" alt="..."> once the owner provides one.
 */
export function ClientMockup({ caption, className }: { caption: string; className?: string }) {
  return (
    <figure className={cn("relative", className)}>
      <div aria-hidden="true" className="glass glass-lens overflow-hidden rounded-[22px] [--g-blur:26px]">
        <div className="relative z-[2] flex items-center gap-2 border-b hairline px-4 py-3">
          <LogoMark className="size-5" />
          <span className="text-[13px] font-medium">MotionClient</span>
          <span className="ml-auto h-1.5 w-10 rounded-full bg-[var(--line-strong)]" />
        </div>
        <div className="relative z-[2] grid grid-cols-[9.5rem_1fr] sm:grid-cols-[11rem_1fr]">
          <ul className="border-r hairline p-2.5 text-[13px]">
            {features.map((f, i) => (
              <li key={f.id} className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-2", i === 0 ? "bg-[var(--accent-soft)] text-fg" : "text-muted")}>
                <FeatureIcon name={f.icon} className="size-4 shrink-0" />
                <span className="truncate">{f.name}</span>
              </li>
            ))}
            {pendingFeatureCount > 0 && <li className="px-2.5 py-2 text-subtle">+{pendingFeatureCount}</li>}
          </ul>
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="h-2.5 w-24 rounded-full bg-[var(--line-strong)]" />
              <span className="flex h-5 w-9 items-center rounded-full bg-accent p-0.5"><span className="ml-auto size-4 rounded-full bg-accent-fg" /></span>
            </div>
            {[72, 46, 88].map((w, i) => (
              <div key={i} className="space-y-2">
                <span className="block h-2 w-16 rounded-full bg-[var(--line)]" />
                <div className="relative h-1.5 rounded-full bg-[var(--line)]">
                  <span className="absolute inset-y-0 left-0 rounded-full bg-accent/80" style={{ width: `${w}%` }} />
                  <span className="absolute top-1/2 size-3.5 -translate-y-1/2 rounded-full border border-[var(--line-strong)] bg-bg shadow" style={{ left: `calc(${w}% - 7px)` }} />
                </div>
              </div>
            ))}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <span className="etched h-14 rounded-xl" />
              <span className="etched h-14 rounded-xl" />
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 flex items-center gap-2 text-xs text-subtle">
        <span className="rounded-full border border-dashed border-[var(--line-strong)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider">mockup</span>
        {caption}
      </figcaption>
    </figure>
  );
}
