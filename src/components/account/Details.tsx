/** What we hold about the person, on their own dashboard. */
export function Details({ rows }: { rows: (readonly [string, string])[] }) {
  return (
    <section>
      <h2 className="text-3xl font-bold">My details</h2>
      <dl className="mt-5 divide-y border-y text-lg">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 py-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <dt className="font-semibold">{label}</dt>
            <dd className="whitespace-pre-line break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
