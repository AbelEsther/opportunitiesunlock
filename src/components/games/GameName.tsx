import { Field } from "@/components/account/fields";
import { Avatar } from "@/components/games/play/Art";
import { useMe } from "@/lib/games/data";

/** The only thing about a student that other players see. The database uses the nickname, whatever a page sends. */
export function GameName({ defaultValue }: { defaultValue?: string | undefined }) {
  const me = useMe(true);
  const profile = me.data?.profile;
  if (me.isPending) return <p role="status">Loading…</p>;
  if (me.data)
    return profile ? (
      <p className="flex items-center gap-3 font-semibold">
        <Avatar player={profile} />
        You play as {profile.nickname}
        <input type="hidden" name="name" value={profile.nickname} />
      </p>
    ) : (
      <p className="font-semibold">Create your player at the top of the Game room first.</p>
    );
  // Until docs/database/game-room.sql is applied.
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
