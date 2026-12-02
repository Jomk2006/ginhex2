export interface LegalSection {
  title: string;
  body: string[];
}

/** Plain, readable long-form page used for the privacy policy and terms. */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <div className="gx-wash">
      <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="gx-ph text-3xl sm:text-4xl">{title}</h1>
        <p className="mt-2 text-xs text-muted-foreground">{updated}</p>
        <p className="mt-6 leading-relaxed text-muted-foreground">{intro}</p>
        {sections.map((s) => (
          <section key={s.title} className="mt-8">
            <h2 className="text-lg font-semibold text-foreground">{s.title}</h2>
            {s.body.map((p) => (
              <p key={p} className="mt-2 leading-relaxed text-muted-foreground">
                {p}
              </p>
            ))}
          </section>
        ))}
      </article>
    </div>
  );
}
