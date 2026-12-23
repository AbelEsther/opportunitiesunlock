import { Field } from "@/components/account/fields";

/** The only thing about a student that other players see. */
export function GameName({ defaultValue }: { defaultValue?: string | undefined }) {
  return (
    <Field
      name="name"
      label="Your name in the game"
      hint="Other players see this. Use a first name or nickname, with letters only."
      required
      minLength={2}
      maxLength={20}
      autoComplete="off"
      defaultValue={defaultValue ?? ""}
    />
  );
}
