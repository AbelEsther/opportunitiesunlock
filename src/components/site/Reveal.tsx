import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { useInViewOnce } from "./use-in-view";

export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const [ref, shown] = useInViewOnce<HTMLDivElement>();
  return (
    <div ref={ref} data-shown={shown} className={cn("reveal", className)}>
      {children}
    </div>
  );
}
