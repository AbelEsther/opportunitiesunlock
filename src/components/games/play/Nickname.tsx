import { useState, type FormEvent, type ReactNode } from "react";

import { FormError, SelectField } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { faces, tell, usePlay, useTakenNumbers, words, type Me } from "@/lib/games/data";
import { wat } from "@/lib/live/time";
import { cn } from "@/lib/utils";

import { Avatar } from "./Art";

export const any = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
const roll = () => ({
  first: any(words.first),
  second: any(words.second),
  number: 1 + Math.floor(Math.random() * 99),
  avatar: any(words.avatar),
  colour: any(words.colour),
});
const read = (profile: NonNullable<Me["profile"]>) => {
  const [first = "", second = "", number = "1"] = profile.nickname.split(" ");
  return {
    first,
    second,
    number: Number(number),
    avatar: profile.avatar,
    colour: profile.colour,
  };
};

/** The picture and colour of a player or a team. */
export function Looks({
  avatar,
  colour,
  onChange,
}: {
  avatar: string;
  colour: string;
  onChange: (change: { avatar?: string; colour?: string }) => void;
}) {
  return (
    <>
      <fieldset>
        <legend className="font-semibold">Picture</legend>
        <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-2">
          {words.avatar.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={avatar === name}
              aria-label={name}
              className={cn(
                "grid h-13 place-content-center rounded-xl border-2 text-3xl",
                avatar === name ? "border-foreground bg-secondary" : "border-border hover:bg-tint",
              )}
              onClick={() => onChange({ avatar: name })}
            >
              {faces[name]}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="font-semibold">Colour</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {words.colour.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={colour === name}
              aria-label={name}
              data-colour={name}
              className={cn(
                "game-card size-11 rounded-full border-4",
                colour === name ? "border-foreground" : "border-transparent",
              )}
              onClick={() => onChange({ colour: name })}
            />
          ))}
        </div>
      </fieldset>
    </>
  );
}

/** Built from lists, so a nickname can never carry a real name, a number to call or an unkind word. */
export function Nickname({
  profile,
  onDone,
  cancel,
}: {
  profile?: Me["profile"];
  onDone?: () => void;
  cancel?: ReactNode;
}) {
  const [choice, setChoice] = useState(() => (profile ? read(profile) : roll()));
  const { run, busy, error } = usePlay();
  // Another student may have these two words with the same number, so those are left out.
  const taken = new Set(useTakenNumbers(choice.first, choice.second).data);
  const free = Array.from({ length: 99 }, (_, i) => i + 1).filter((n) => !taken.has(n));
  const clash = taken.has(choice.number);
  const number = clash ? (free[0] ?? choice.number) : choice.number;

  const set = (change: Partial<typeof choice>) => setChoice({ ...choice, ...change });
  const fixed = Boolean(profile && new Date(profile.rename_from).getTime() > Date.now());
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const saved = await run(() =>
      tell("play_set_profile", {
        p_first: choice.first,
        p_second: choice.second,
        p_number: number,
        p_avatar: choice.avatar,
        p_colour: choice.colour,
      }),
    );
    if (saved) onDone?.();
  };
  return (
    <form
      className="game-pop grid max-w-2xl gap-6 rounded-3xl border-2 border-foreground p-5 sm:p-8"
      onSubmit={(event) => void submit(event)}
    >
      <div>
        <h2 className="text-3xl font-extrabold">
          {profile ? "Change your player" : "Create your player"}
        </h2>
        <p className="mt-2 text-lg">
          Other players see only your nickname and picture, never your name, email or phone number.{" "}
          <strong>When you play ranked, your score appears on the leaderboards.</strong> Mentors and
          administrators can see who you are.
        </p>
      </div>
      <p className="flex items-center gap-4" role="status">
        <Avatar player={choice} className="size-20 text-5xl" />
        <span className="font-display text-3xl font-extrabold">
          {choice.first} {choice.second} {number}
        </span>
      </p>
      <Looks avatar={choice.avatar} colour={choice.colour} onChange={set} />
      {fixed ? (
        <p className="text-muted-foreground">
          You can change your nickname again from {wat(profile!.rename_from)}. You can change your
          picture and colour now.
        </p>
      ) : (
        <div className="grid items-end gap-4 sm:grid-cols-3">
          <SelectField
            label="First word"
            value={choice.first}
            onChange={(event) => set({ first: event.target.value })}
          >
            {words.first.map((word) => (
              <option key={word}>{word}</option>
            ))}
          </SelectField>
          <SelectField
            label="Second word"
            value={choice.second}
            onChange={(event) => set({ second: event.target.value })}
          >
            {words.second.map((word) => (
              <option key={word}>{word}</option>
            ))}
          </SelectField>
          <SelectField
            label="Number"
            value={number}
            onChange={(event) => set({ number: Number(event.target.value) })}
          >
            {free.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </SelectField>
        </div>
      )}
      {taken.size && !fixed ? (
        <p className="text-muted-foreground">
          Numbers that other students have with “{choice.first} {choice.second}” are not in the
          list.
        </p>
      ) : null}
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={buttonClass("cta")}>
          {busy ? "Saving…" : profile ? "Save" : "Save my player"}
        </button>
        {fixed ? null : (
          <button
            type="button"
            className={buttonClass("outline")}
            onClick={() => setChoice(roll())}
          >
            🎲 Surprise me
          </button>
        )}
        {cancel}
      </div>
    </form>
  );
}
