import { cn } from "@/lib/utils";

const base =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-semibold transition-colors";

const variants = {
  /** The warm accent: the one action we most want taken. */
  cta: "bg-cta text-cta-foreground hover:bg-cta-hover",
  outline: "border-2 border-foreground text-foreground hover:bg-foreground hover:text-background",
  /** For bold colour sections. */
  light:
    "border-2 border-primary-foreground/70 text-primary-foreground hover:bg-background hover:text-foreground",
  ghost: "text-foreground hover:bg-secondary",
} as const;

export function buttonClass(variant: keyof typeof variants = "cta", className?: string) {
  return cn(base, variants[variant], className);
}
