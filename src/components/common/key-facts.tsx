/** "Key facts" summary block — short, quotable statements for readers and answer engines. */
export function KeyFacts({
  title = "Key facts",
  facts,
  id = "key-facts",
}: {
  title?: string;
  facts: { label: string; value: string }[];
  id?: string;
}) {
  return (
    <section aria-labelledby={id} className="rounded-xl border border-gold/50 bg-accent/60 p-5">
      <h2 id={id} className="text-lg font-semibold text-primary">
        {title}
      </h2>
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {facts.map((f) => (
          <div key={f.label} className="flex flex-col">
            <dt className="font-medium">{f.label}</dt>
            <dd className="text-muted-foreground">{f.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
