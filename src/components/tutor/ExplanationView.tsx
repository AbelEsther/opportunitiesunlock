import type { ReactNode } from "react";

import type { Answer, Explanation } from "@/lib/tutor/schema";

import { PictureView } from "./PictureView";

/** Says whether an answer came from the student's own material, and where in it. */
export function Source({ from, refs }: Pick<Answer, "from" | "refs">) {
  if (from === "general") return null;
  return (
    <p className="rounded-xl bg-secondary px-4 py-3 font-medium">
      {from === "not_in_material"
        ? "This was not in the material you added, so this is a general answer."
        : refs.length
          ? `From your material: ${refs.join(", ")}`
          : "From your material"}
    </p>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-2xl font-bold">{title}</h3>
      <div className="mt-3 grid gap-3">{children}</div>
    </section>
  );
}

const Points = ({ items }: { items: readonly string[] }) => (
  <ul className="grid gap-3">
    {items.map((item) => (
      <li key={item} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
        <span className="arch mt-1.5 h-5 w-3.5 bg-primary" aria-hidden="true" />
        {item}
      </li>
    ))}
  </ul>
);

export function ExplanationView({ explanation }: { explanation: Explanation }) {
  return (
    <div className="grid max-w-3xl gap-10 text-lg [&_li]:whitespace-pre-line [&_p]:whitespace-pre-line">
      <div className="grid gap-4">
        <p className="text-xl font-medium">{explanation.summary}</p>
        <Source from={explanation.from} refs={explanation.refs} />
      </div>
      <PictureView picture={explanation.picture} />
      <Part title="Explanation">
        {explanation.explanation.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </Part>
      <Part title="Worked example">
        <p className="font-semibold">{explanation.example.title}</p>
        <ol className="grid list-decimal gap-2 pl-6 marker:font-bold">
          {explanation.example.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </Part>
      <Part title="Remember">
        <Points items={explanation.keyPoints} />
      </Part>
      <Part title="Common mistakes">
        <Points items={explanation.mistakes} />
      </Part>
    </div>
  );
}
