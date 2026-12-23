import type { MentorCard } from "@/lib/account/mentor-application";

/** What students see of an approved mentor: name, photo, subjects and bio, and nothing else. */
export function MentorCardView({
  name,
  subjects,
  card,
}: {
  name: string;
  subjects: string[];
  card: MentorCard | undefined;
}) {
  return (
    <span className="flex min-w-0 flex-1 basis-56 gap-4">
      {card ? (
        <img
          src={card.photo}
          alt=""
          className="size-16 shrink-0 rounded-full border bg-background object-cover"
        />
      ) : null}
      <span className="min-w-0 break-words">
        <strong className="block text-lg">{name}</strong>
        {subjects.join(", ")}
        {card ? <span className="mt-2 block">{card.bio}</span> : null}
      </span>
    </span>
  );
}
