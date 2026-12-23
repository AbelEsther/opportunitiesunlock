import { Star } from "lucide-react";

import { starsFor } from "@/lib/study/games";
import { cn } from "@/lib/utils";

/** One star at 50%, two at 70% and three at 90%. */
export function Stars({ score, className = "size-6" }: { score: number; className?: string }) {
  const earned = starsFor(score);
  return (
    <span role="img" aria-label={`${earned} of 3 stars`} className="inline-flex gap-1 align-middle">
      {[1, 2, 3].map((n) => (
        <Star
          key={n}
          aria-hidden="true"
          className={cn(className, n <= earned ? "fill-cta text-cta" : "text-muted-foreground")}
        />
      ))}
    </span>
  );
}
