import type { PublicationItem } from '../data/siteData';

/** One publication: type and year, title, description, and the abstract behind a toggle. */
export function PublicationCard({ pub }: { pub: PublicationItem }) {
  return (
    <article
      className="border border-[var(--line)] rounded-2xl bg-[var(--panel)] px-5 py-4 sm:px-6 sm:py-5 md:px-7 hover:border-[var(--line-strong)] transition-colors duration-200 shadow-sm flex flex-col justify-between group not-italic"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3.5 mb-4 border-b border-[var(--line)] not-italic">
          <div className="flex flex-wrap items-center gap-2 text-xs font-[var(--ui)] not-italic">
            <span className="font-semibold uppercase tracking-wider text-[var(--accent)] not-italic">
              {pub.type}
            </span>
            <span className="text-[var(--faint)]">·</span>
            <span className="text-[var(--muted)] not-italic">{pub.year}</span>
          </div>
          {pub.doi ? (
            <span className="max-w-full break-all text-xs text-[var(--muted)] bg-[var(--panel-2)] px-2.5 py-1 rounded-md border border-[var(--line)] not-italic">
              DOI: {pub.doi}
            </span>
          ) : (
            <span className="text-xs font-[var(--ui)] text-[var(--faint)] not-italic">
              {pub.link ? 'Published online' : 'Manuscript'}
            </span>
          )}
        </div>

        <div className="pub-box">
        <h3 className="text-lg sm:text-xl font-bold text-[var(--ink)] leading-snug not-italic">
          {pub.bilingualTitle ? (
            <div className="not-italic">
              {pub.link ? (
                <a
                  href={pub.link}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-start gap-2 group-hover:text-[var(--accent)] transition-colors not-italic"
                >
                  <span
                    lang="bn"
                    className="font-['Noto_Sans_Bengali'] font-medium text-base sm:text-lg leading-[1.45] text-[var(--ink)] block not-italic"
                  >
                    {pub.bilingualTitle.bn}
                  </span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                <span
                  lang="bn"
                  className="font-['Noto_Sans_Bengali'] font-medium text-base sm:text-lg leading-[1.45] text-[var(--ink)] block not-italic"
                >
                  {pub.bilingualTitle.bn}
                </span>
              )}
              <div className="mt-1.5 text-xs sm:text-sm not-italic text-[var(--muted)] flex items-baseline gap-2">
                <span className="text-[11px] uppercase tracking-widest text-[var(--faint)] font-semibold shrink-0 not-italic">
                  EN:
                </span>
                <span className="not-italic font-normal pub-title-font">{pub.bilingualTitle.en}</span>
              </div>
            </div>
          ) : pub.link ? (
            <a
              href={pub.link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-start gap-2 group-hover:text-[var(--accent)] transition-colors not-italic"
            >
              <span className="not-italic">{pub.title}</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            <span className="not-italic">{pub.title}</span>
          )}
        </h3>

        <p className="mt-3.5 text-base text-[var(--ink)] opacity-90 leading-relaxed font-[var(--body)] text-justify-body not-italic">
          {pub.desc}
        </p>
        </div>
      </div>

      {/* Abstract toggle and "Open Publication" share one row: the button sits on the right of the
          toggle, and the opened abstract uses the full width below it (see .pub-actions). */}
      {(pub.abstract || pub.link) && (
        <div className={`pub-actions not-italic${pub.abstract ? ' has-abstract' : ''}`}>
          {pub.abstract && (
            <details className="pub-abstract">
              <summary>{pub.abstractLabel ?? 'Working abstract'}</summary>
              <p lang={pub.abstractLang} className="pub-abstract-text">{pub.abstract}</p>
              <p className="pub-abstract-note">{pub.abstractNote ?? 'Working abstract. This paper is not published yet, and the details may change.'}</p>
            </details>
          )}
          {pub.link && (
            <a href={pub.link} target="_blank" rel="noreferrer" className="pub-open-btn not-italic">
              <span className="not-italic">Open Publication</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
        </div>
      )}
    </article>
  );
}
