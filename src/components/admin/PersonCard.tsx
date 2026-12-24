import { PersonFacts } from "@/components/account/PersonFields";
import { usePersonOf } from "@/lib/account/person";

/** For administrators only. The database refuses everyone else. */
export function PersonCard({ id, adult }: { id: string; adult?: boolean }) {
  const { data, isError } = usePersonOf(id);
  if (isError) return <p>We could not load their age, gender and WhatsApp.</p>;
  if (!data?.on) return null;
  if (!data.saved)
    return (
      <p className="text-muted-foreground">
        Age, gender, WhatsApp and social media: not given. They joined before we asked, and can add
        them on their details page.
      </p>
    );
  return (
    <div>
      {adult === true && data.saved.age < 18 ? (
        <p className="mb-3 font-semibold text-destructive">
          They joined as 18 or over, but have since given an age under 18. Check whether you need a
          parent’s consent.
        </p>
      ) : null}
      <PersonFacts saved={data.saved} />
    </div>
  );
}
