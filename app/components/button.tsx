import { Link, type LinkProps } from "react-router";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "~/lib/cn";
import { Spinner } from "./spinner";

type Variant = "primary" | "glass" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium select-none " +
  "transition-[background-color,color,box-shadow,transform,opacity] duration-200 ease-out-soft " +
  "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-55 aria-disabled:pointer-events-none aria-disabled:opacity-55";

const variants: Record<Variant, string> = {
  primary:
    "bg-accent text-accent-fg hover:bg-accent-hover shadow-[inset_0_1px_0_oklch(1_0_0/0.25),0_8px_24px_-10px_var(--accent)]",
  glass: "glass glass-thin text-fg hover:[--g-fill:var(--glass-strong)]",
  ghost: "text-muted hover:text-fg hover:bg-[var(--accent-soft)]",
  danger: "bg-bad/90 text-white hover:bg-bad",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-5 text-[0.95rem]",
  lg: "h-13 px-7 text-base",
};

export const buttonClass = (variant: Variant = "primary", size: Size = "md", className?: string) =>
  cn(base, variants[variant], sizes[size], className);

type CommonProps = { variant?: Variant; size?: Size; className?: string; children: ReactNode };

export const Button = forwardRef<
  HTMLButtonElement,
  CommonProps & ButtonHTMLAttributes<HTMLButtonElement> & { pending?: boolean; pendingLabel?: string }
>(function Button({ variant, size, className, children, pending, pendingLabel, disabled, ...rest }, ref) {
  return (
    <button
      ref={ref}
      className={buttonClass(variant, size, className)}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...rest}
    >
      {pending ? (
        <>
          <Spinner className="size-4" />
          <span>{pendingLabel ?? children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
});

export function ButtonLink({ variant, size, className, children, ...rest }: CommonProps & LinkProps) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}
