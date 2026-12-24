import { ImagePlus } from "lucide-react";
import { useId, useState, type ChangeEvent, type ReactNode } from "react";

import { buttonClass } from "@/components/site/buttons";
import { countWords } from "@/lib/account/mentor-application";
import { PICTURE_TYPES, PictureProblem, prepareProfilePhoto, readCvFile } from "@/lib/pictures";
import { cn } from "@/lib/utils";

import { FormError } from "./fields";

/** One numbered part of the application, with who can see it. */
export function Part({
  title,
  who,
  children,
}: {
  title: string;
  who?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid gap-6 border-t pt-8">
      <div>
        <h2 id={id} className="text-2xl font-bold">
          {title}
        </h2>
        {who ? <p className="mt-1 text-muted-foreground">{who}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function LongAnswer({
  label,
  hint,
  min,
  max,
  rows = 7,
  characters,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  min: number;
  max?: number;
  rows?: number;
  characters: number;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const words = countWords(value);
  const over = max !== undefined && words > max;
  return (
    <div>
      <label className="block font-semibold">
        {label}
        <span className="block font-normal text-muted-foreground">
          {hint ? `${hint} ` : ""}
          {max ? `Between ${min} and ${max} words.` : `At least ${min} words.`}
        </span>
        <textarea
          rows={rows}
          required
          maxLength={characters}
          aria-describedby={id}
          className="mt-2 block w-full rounded-xl border-2 border-input bg-background px-4 py-3 font-normal"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <p
        id={id}
        className={cn(
          "mt-2 font-semibold",
          over ? "text-destructive" : words >= min ? "text-primary" : "text-muted-foreground",
        )}
      >
        {over
          ? `${words} words. Take out ${words - max}.`
          : words >= min
            ? `${words} words. That is enough.`
            : `${words} of ${min} words`}
      </p>
    </div>
  );
}

export const pickClass = buttonClass(
  "outline",
  "cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
);

/** Reads one chosen file, and says in plain words what is wrong with it. */
export function useFile(
  read: (file: File) => Promise<string>,
  onRead: (data: string, name: string) => void,
) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      onRead(await read(file), file.name);
    } catch (problem) {
      setError(
        problem instanceof PictureProblem
          ? problem.message
          : "We could not open this file. Try another one.",
      );
    }
    setBusy(false);
  };
  return { busy, error, pick };
}

export function PhotoField({
  value,
  onChange,
}: {
  value: string;
  onChange: (photo: string) => void;
}) {
  const { busy, error, pick } = useFile(prepareProfilePhoto, onChange);
  const id = useId();
  return (
    <div>
      <p className="font-semibold">Profile photo</p>
      <p id={id} className="text-muted-foreground">
        A clear photo of your face, on your own. We cut it to a square.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-5">
        {value ? (
          <img src={value} alt="You" className="size-28 rounded-full border object-cover" />
        ) : null}
        <label className={pickClass}>
          <ImagePlus className="size-5" aria-hidden="true" />
          {busy ? "Adding…" : value ? "Change the photo" : "Add your photo"}
          <input
            type="file"
            accept={PICTURE_TYPES}
            disabled={busy}
            aria-describedby={id}
            className="sr-only"
            onChange={(event) => void pick(event)}
          />
        </label>
      </div>
      <FormError>{error}</FormError>
    </div>
  );
}

export function CvField({
  name,
  onChange,
}: {
  /** The name of the chosen file, or empty. */
  name: string;
  onChange: (cv: string, name: string) => void;
}) {
  const { busy, error, pick } = useFile(readCvFile, onChange);
  const id = useId();
  return (
    <div>
      <p className="font-semibold">CV (optional)</p>
      <p id={id} className="text-muted-foreground">
        A PDF of up to 2 MB.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <label className={pickClass}>
          {busy ? "Adding…" : name ? "Choose another CV" : "Add your CV"}
          <input
            type="file"
            accept="application/pdf,.pdf"
            disabled={busy}
            aria-describedby={id}
            className="sr-only"
            onChange={(event) => void pick(event)}
          />
        </label>
        {name ? (
          <p className="min-w-0 break-all">
            {name}{" "}
            <button
              type="button"
              className="min-h-11 font-semibold text-primary underline underline-offset-4"
              onClick={() => onChange("", "")}
            >
              Remove
            </button>
          </p>
        ) : null}
      </div>
      <FormError>{error}</FormError>
    </div>
  );
}
