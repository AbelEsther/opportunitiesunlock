import { Check } from "lucide-react";

import { findBadges, weeklyStreak } from "@/lib/study/encouragement";
import type { StudyState } from "@/lib/study/store";
import { cn } from "@/lib/utils";

export function Encouragement({ study }: { study: StudyState }) {
  const today = new Date();
  const { weeks, rested } = weeklyStreak(study, today);
  const badges = findBadges(study, today);
  return (
    <div className="mt-10 grid gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
      <div className="arch flex h-52 w-40 flex-col items-center justify-center bg-deep pt-5 text-center text-deep-foreground">
        <p className="font-display text-6xl font-extrabold leading-none">{weeks}</p>
        <p className="mt-2 px-3 font-semibold">{weeks === 1 ? "week" : "weeks"} in a row</p>
      </div>
      <div>
        <p className="text-muted-foreground">
          {rested
            ? "You have used your rest week. Study a little this week to keep going."
            : "Any study in a week counts. You can also miss one week without losing your place."}
        </p>
        <h3 className="mt-5 text-2xl font-bold">Badges</h3>
        <ul className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {badges.map(({ name, how, earned }) => (
            <li key={name} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
              <span
                className={cn(
                  "arch flex h-11 w-8 items-center justify-center",
                  earned ? "bg-cta text-cta-foreground" : "bg-secondary",
                )}
              >
                {earned ? <Check className="size-5" aria-label="Earned" /> : null}
              </span>
              <span>
                <span className="block font-semibold">{name}</span>
                <span className="block text-sm text-muted-foreground">{how}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
