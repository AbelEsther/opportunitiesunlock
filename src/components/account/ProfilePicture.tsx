import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus } from "lucide-react";
import { useState, type FormEvent } from "react";

import { buttonClass } from "@/components/site/buttons";
import { friendly } from "@/lib/account/details";
import { saveAdminName, savePicture, useWho } from "@/lib/account/picture";
import type { Account } from "@/lib/account/use-account";
import { PICTURE_TYPES, prepareLogo, prepareProfilePhoto } from "@/lib/pictures";
import { cn } from "@/lib/utils";

import { Field, FormError } from "./fields";
import { pickClass, useFile } from "./MentorFields";

const initials = (name: string) =>
  name
    .replace(/@.*/, "")
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");

/** A person’s picture in a circle, a logo in a square, or their first letters until there is one. */
export function Face({
  image,
  name,
  logo,
  className,
}: {
  image: string | null | undefined;
  name: string;
  logo: boolean;
  className?: string;
}) {
  const shape = cn(
    "size-20 shrink-0 border bg-white",
    logo ? "rounded-2xl" : "rounded-full",
    className,
  );
  return image ? (
    <img src={image} alt="" className={cn(shape, logo ? "object-contain p-1" : "object-cover")} />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        shape,
        "grid place-content-center bg-secondary font-display text-2xl font-bold",
      )}
    >
      {initials(name)}
    </span>
  );
}

/** At the top of My details, in the middle, where the person can change it. */
export function PictureEditor({ account }: { account: Extract<Account, { email: string }> }) {
  const queries = useQueryClient();
  const { who, picture, ready } = useWho();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState("");
  const save = async (image: string | null) => {
    setSaving(true);
    setProblem("");
    setDone("");
    try {
      await savePicture(image);
      await queries.invalidateQueries({ queryKey: ["account", "picture"] });
      setDone(image ? "Saved." : "Removed.");
    } catch (error) {
      setProblem(friendly(error as Error));
    }
    setSaving(false);
  };
  const { busy, error, pick } = useFile(
    who?.logo ? prepareLogo : prepareProfilePhoto,
    (image) => void save(image),
  );
  if (!who || !ready) return null;
  const what = who.logo ? "logo" : "picture";
  const image = picture?.image;
  const sees =
    account.status === "student"
      ? "Only you see this picture."
      : who.logo
        ? account.status === "school"
          ? "You and your other admin see this logo."
          : "Only you see this logo."
        : "mentor" in account && account.mentor
          ? "Students in your group see this picture beside your name."
          : "Only you see this picture.";
  return (
    <section
      aria-label={`Your ${what}`}
      className="mb-12 grid grid-cols-1 justify-items-center gap-3 text-center"
    >
      <Face image={image} name={who.name} logo={who.logo} className="size-32 text-4xl" />
      <p className="max-w-full [overflow-wrap:anywhere] font-display text-2xl font-bold">
        {who.name}
      </p>
      <p className="text-muted-foreground">{who.role}</p>
      {picture?.name !== undefined && account.status === "new" ? (
        <AdminName key={who.name} name={who.name} />
      ) : null}
      {picture ? (
        <>
          <div className="flex flex-wrap justify-center gap-3">
            <label className={pickClass}>
              <ImagePlus className="size-5" aria-hidden="true" />
              {busy || saving ? "Saving…" : image ? `Change the ${what}` : `Add a ${what}`}
              <input
                type="file"
                accept={PICTURE_TYPES}
                disabled={busy || saving}
                className="sr-only"
                onChange={(event) => void pick(event)}
              />
            </label>
            {picture.own ? (
              <button
                type="button"
                disabled={busy || saving}
                className={buttonClass("ghost")}
                onClick={() => void save(null)}
              >
                Remove
              </button>
            ) : null}
          </div>
          <p className="text-muted-foreground">{sees}</p>
          <p role="status" className="font-semibold empty:hidden">
            {done}
          </p>
          <FormError>{error || problem}</FormError>
        </>
      ) : null}
    </section>
  );
}

/** Administrators have no form with their name on it, so they add it here. */
function AdminName({ name }: { name: string }) {
  const queries = useQueryClient();
  const [open, setOpen] = useState(name === "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = String(new FormData(event.currentTarget).get("admin-name")).trim();
    if (typed.length < 2 || typed.includes("@"))
      return setProblem("Enter a name, not an email address.");
    setBusy(true);
    setProblem("");
    try {
      await saveAdminName(typed);
      await queries.invalidateQueries({ queryKey: ["account", "picture"] });
      setOpen(false);
    } catch (error) {
      setProblem(friendly(error as Error));
    }
    setBusy(false);
  };
  if (!open)
    return (
      <button
        type="button"
        className="min-h-11 font-semibold text-primary underline underline-offset-4"
        onClick={() => setOpen(true)}
      >
        Change the name
      </button>
    );
  return (
    <form
      className="mb-4 grid w-full max-w-sm gap-3 text-left"
      onSubmit={(event) => void save(event)}
    >
      <Field
        name="admin-name"
        label="Your name"
        hint="It shows under your picture, in place of your email."
        required
        minLength={2}
        maxLength={60}
        autoComplete="name"
        defaultValue={name}
      />
      <FormError>{problem}</FormError>
      <button type="submit" disabled={busy} className={buttonClass("cta", "disabled:opacity-60")}>
        {busy ? "Saving…" : "Save the name"}
      </button>
    </form>
  );
}

/** On the sign-up forms. They can leave it for later. */
export function PictureField({
  value,
  onChange,
  logo = false,
  hint,
}: {
  value: string;
  onChange: (image: string) => void;
  logo?: boolean;
  hint: string;
}) {
  const { busy, error, pick } = useFile(logo ? prepareLogo : prepareProfilePhoto, onChange);
  const what = logo ? "logo" : "picture";
  return (
    <div>
      <p className="font-semibold">{logo ? "Your logo" : "Your picture"} (you can add it later)</p>
      <p className="text-muted-foreground">{hint}</p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        {value ? <Face image={value} name="" logo={logo} className="size-24" /> : null}
        <label className={pickClass}>
          <ImagePlus className="size-5" aria-hidden="true" />
          {busy ? "Adding…" : value ? `Change the ${what}` : `Add a ${what}`}
          <input
            type="file"
            accept={PICTURE_TYPES}
            disabled={busy}
            className="sr-only"
            onChange={(event) => void pick(event)}
          />
        </label>
        {value ? (
          <button type="button" className={buttonClass("ghost")} onClick={() => onChange("")}>
            Remove
          </button>
        ) : null}
      </div>
      <FormError>{error}</FormError>
    </div>
  );
}
