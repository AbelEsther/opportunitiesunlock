import logo from "@/assets/logo.jpg.asset.json";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

/** The platform's name, always with who runs it underneath. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("block leading-none", className)}>
      <span className="block font-display text-2xl font-extrabold tracking-tight sm:text-[1.75rem]">
        Unlock<span className="text-primary">JAMB</span>
      </span>
      <span className="mt-1 block whitespace-nowrap text-xs font-semibold text-muted-foreground sm:text-sm">
        {site.byline}
      </span>
    </span>
  );
}

/** The Opportunities Unlock logo, used exactly as supplied. It sits on white only. */
export function Logo({ className }: { className?: string }) {
  return (
    <img
      src={logo.url}
      alt={site.owner}
      width={1635}
      height={602}
      loading="lazy"
      decoding="async"
      className={cn("site-logo h-14 w-auto md:h-16", className)}
    />
  );
}
