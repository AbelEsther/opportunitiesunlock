import logo from "@/assets/logo.jpg.asset.json";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

/** The owner's logo, used exactly as supplied. It sits on white only. */
export function Logo({ className, eager = false }: { className?: string; eager?: boolean }) {
  return (
    <img
      src={logo.url}
      alt={site.shortName}
      width={1635}
      height={602}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={cn("site-logo h-14 w-auto md:h-16", className)}
    />
  );
}
