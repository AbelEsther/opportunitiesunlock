import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import { site } from "@/lib/site";
import { addToPlan } from "@/lib/study/store";

const text = {
  added: "Added. You will find it in your study plan.",
  already: "These are in your study plan already, or there is no free session left for them.",
  "no-plan": "You do not have a study plan on this device yet.",
} as const;

export function AddToPlan({ topics }: { topics: readonly { subject: string; topic: string }[] }) {
  const [done, setDone] = useState<keyof typeof text | null>(null);
  if (done) {
    return (
      <p role="status" className="text-lg font-semibold">
        {text[done]}{" "}
        <Link
          to={done === "no-plan" ? "/get-started" : "/study-plan"}
          className="text-primary underline underline-offset-4"
        >
          {done === "no-plan" ? site.readinessLabel : "Open my study plan"}
        </Link>
      </p>
    );
  }
  return (
    <button
      type="button"
      className={buttonClass("cta", "justify-self-start")}
      onClick={() => setDone(addToPlan(topics, new Date()))}
    >
      Add {topics.length === 1 ? topics[0]?.topic : "weak topics"} to my study plan
    </button>
  );
}
