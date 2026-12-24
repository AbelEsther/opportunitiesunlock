import { useState, type ReactNode } from "react";

import { FormError, SelectField } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { words } from "@/lib/games/data";

import { Avatar } from "./Art";
import { any, Looks } from "./Nickname";

const roll = () => ({
  first: any(words.first),
  second: any(words.team),
  number: 1 + Math.floor(Math.random() * 99),
  avatar: any(words.avatar),
  colour: any(words.colour),
});
export type TeamChoice = ReturnType<typeof roll>;
/** As the database wants it. */
export const teamArgs = ({ first, second, number, avatar, colour }: TeamChoice) => ({
  p_first: first,
  p_second: second,
  p_number: number,
  p_avatar: avatar,
  p_colour: colour,
});

/** Team names come from lists, like nicknames, so none can be unkind or carry a real name. */
export function TeamForm({
  busy,
  error,
  children,
  onMake,
}: {
  busy: boolean;
  error: string;
  children?: ReactNode;
  onMake: (choice: TeamChoice) => void;
}) {
  const [choice, setChoice] = useState(roll);
  const set = (change: Partial<TeamChoice>) => setChoice({ ...choice, ...change });
  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        onMake(choice);
      }}
    >
      <p className="flex items-center gap-4" role="status">
        <Avatar player={choice} className="size-20 text-5xl" />
        <span className="font-display text-3xl font-extrabold">
          {choice.first} {choice.second} {choice.number}
        </span>
      </p>
      <Looks avatar={choice.avatar} colour={choice.colour} onChange={set} />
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
          {words.team.map((word) => (
            <option key={word}>{word}</option>
          ))}
        </SelectField>
        <SelectField
          label="Number"
          value={choice.number}
          onChange={(event) => set({ number: Number(event.target.value) })}
        >
          {Array.from({ length: 99 }, (_, i) => (
            <option key={i}>{i + 1}</option>
          ))}
        </SelectField>
      </div>
      {children}
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={buttonClass("cta")}>
          {busy ? "Saving…" : "Create the team"}
        </button>
        <button type="button" className={buttonClass("outline")} onClick={() => setChoice(roll())}>
          🎲 Surprise me
        </button>
      </div>
    </form>
  );
}
