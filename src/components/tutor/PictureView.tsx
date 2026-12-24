import { useState } from "react";

import { pictureUrl, type Picture } from "@/lib/tutor/picture";

/** A drawing from the tutor. Older saved lessons have none. */
export function PictureView({ picture }: { picture: Picture | "failed" | null | undefined }) {
  const [broken, setBroken] = useState(false);
  if (!picture) return null;
  if (picture === "failed" || broken)
    return (
      <p className="rounded-xl bg-secondary px-4 py-3 font-medium">
        The diagram did not come out properly this time. Ask for it again below.
      </p>
    );
  return (
    <figure className="max-w-xl overflow-hidden rounded-2xl border-2 border-input">
      {/* Always white behind it, because the tutor draws for a white page. */}
      <img
        src={pictureUrl(picture.svg)}
        alt={picture.alt}
        className="block h-auto w-full bg-white p-2 sm:p-4"
        onError={() => setBroken(true)}
      />
      <figcaption className="border-t-2 border-input bg-tint px-4 py-3 text-base">
        <strong className="block">{picture.title}</strong>
        Drawn by the AI tutor. Check it against your textbook.
      </figcaption>
    </figure>
  );
}
