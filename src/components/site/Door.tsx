import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { useInViewOnce } from "./use-in-view";

function Leaf({ side }: { side: "left" | "right" }) {
  return (
    <span className="door-leaf" data-side={side} aria-hidden="true">
      <span className="absolute inset-[9%] top-[22%] rounded-sm border border-primary-foreground/30" />
      <span
        className={cn(
          "absolute top-[58%] size-[9%] min-h-2 min-w-2 rounded-full bg-cta",
          side === "left" ? "right-[10%]" : "left-[10%]",
        )}
        style={{ aspectRatio: "1" }}
      />
    </span>
  );
}

/**
 * The arched doorway. Its two leaves swing inwards to show whatever is inside:
 * once when the page loads ("load"), or when it scrolls into view ("scroll").
 */
export function Door({
  children,
  when = "scroll",
  className,
  frameClassName,
}: {
  children: ReactNode;
  when?: "load" | "scroll";
  className?: string;
  frameClassName?: string;
}) {
  const [ref, inView] = useInViewOnce<HTMLDivElement>(0.5);
  const open = when === "load" ? true : inView;

  return (
    <div ref={ref} className={cn("arch bg-deep p-[3.5%]", frameClassName)}>
      <div
        data-open={open}
        data-onload={when === "load"}
        className={cn("arch door-opening relative overflow-hidden bg-card", className)}
      >
        {children}
        <Leaf side="left" />
        <Leaf side="right" />
      </div>
    </div>
  );
}

/** An arched picture frame for illustrations. */
export function ArchFrame({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    <div className={cn("arch bg-deep p-[3%]", className)}>
      <img
        src={src}
        alt={alt}
        width={720}
        height={960}
        loading="lazy"
        data-decorative=""
        decoding="async"
        className="arch aspect-[3/4] w-full object-cover"
      />
    </div>
  );
}
