import { ImagePlus, X } from "lucide-react";
import { useState, type ChangeEvent } from "react";

import { FormError } from "@/components/account/fields";
import { MAX_PICTURES, PICTURE_TYPES, PictureProblem, preparePicture } from "@/lib/pictures";

import { buttonClass } from "./buttons";

export type Picture = { id: string; name: string; data: string };

export function AddPictures({
  pictures,
  onChange,
}: {
  pictures: Picture[];
  onChange: (pictures: Picture[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const room = MAX_PICTURES - pictures.length;

  const add = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    // Lets someone remove a picture and then choose the same one again.
    event.target.value = "";
    setError(files.length > room ? `You can add up to ${MAX_PICTURES} pictures.` : "");
    setBusy(true);
    const added: Picture[] = [];
    for (const file of files.slice(0, room)) {
      try {
        added.push({
          id: crypto.randomUUID(),
          name: file.name,
          data: await preparePicture(file),
        });
      } catch (problem) {
        setError(
          problem instanceof PictureProblem
            ? `${file.name}: ${problem.message}`
            : "We could not add this picture. Try another one.",
        );
      }
    }
    onChange([...pictures, ...added]);
    setBusy(false);
  };

  return (
    <div>
      <p className="font-semibold">Pictures (optional)</p>
      <p id="pictures-hint" className="mt-1 text-muted-foreground">
        A photo or screenshot of the problem, up to {MAX_PICTURES}. Leave out faces, passwords and
        PINs.
      </p>
      {pictures.length ? (
        <div role="list" className="mt-4 flex flex-wrap gap-5">
          {pictures.map(({ id, name, data }) => (
            <div role="listitem" key={id} className="relative">
              <img src={data} alt={name} className="h-32 w-32 rounded-xl border object-cover" />
              <button
                type="button"
                aria-label={`Remove ${name}`}
                className="absolute -right-2 -top-2 inline-flex size-11 items-center justify-center rounded-full border-2 border-foreground bg-background"
                onClick={() => {
                  setError("");
                  onChange(pictures.filter((item) => item.id !== id));
                }}
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      ) : null}
      {room > 0 ? (
        <label
          className={buttonClass(
            "outline",
            "mt-3 cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
          )}
        >
          <ImagePlus className="size-5" aria-hidden="true" />
          {busy ? "Adding…" : pictures.length ? "Add another picture" : "Add a picture"}
          <input
            type="file"
            accept={PICTURE_TYPES}
            multiple
            disabled={busy}
            aria-describedby="pictures-hint"
            className="sr-only"
            onChange={(event) => void add(event)}
          />
        </label>
      ) : null}
      <FormError>{error}</FormError>
    </div>
  );
}
