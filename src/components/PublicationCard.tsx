import { useCallback, useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import type { PublicationItem } from '../data/siteData';

const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'];
const BN_TITLE = "font-['Noto_Sans_Bengali'] font-medium text-base sm:text-lg leading-[1.45] text-[var(--ink)] block not-italic";

/** One publication: type and year, title, description, and the abstract.
 * As a card (home page) the abstract opens in a reading window, so the cards keep their size.
 * As a row (the page with all publications) it opens in place, below the row's text. */
export function PublicationCard({ pub, layout = 'card' }: { pub: PublicationItem; layout?: 'card' | 'row' }) {
  const reader = useRef<HTMLDialogElement>(null);
  const readerTitle = useId();
  const row = layout === 'row';
  const label = pub.abstractLabel ?? 'Working Abstract';
  const note = pub.abstractNote ?? 'Working abstract. This paper is not published yet, and the details may change.';

  // While the reading window is open the page behind it stays still: a wheel turn or a one-finger swipe that the
  // window's own text cannot use is dropped. The listeners are on the document, because a wheel turn over the dark
  // area cannot be cancelled from the dialog, and they are there only while the window is open.
  // Zooming stays free: Ctrl + wheel (a pinch on a touchpad arrives like that too) and a two-finger pinch.
  const hold = useCallback((e: WheelEvent | TouchEvent) => {
    const win = reader.current;
    if (!win?.open || e.ctrlKey || ('touches' in e && e.touches.length > 1)) return;
    const onText = e.target instanceof Node && e.target !== win && win.contains(e.target);
    if (!onText || win.scrollHeight <= win.clientHeight) e.preventDefault();
  }, []);
  const release = useCallback(() => {
    document.removeEventListener('wheel', hold);
    document.removeEventListener('touchmove', hold);
  }, [hold]);
  const openReader = () => {
    reader.current?.showModal();
    document.addEventListener('wheel', hold, { passive: false });
    document.addEventListener('touchmove', hold, { passive: false });
  };
  useEffect(() => release, [release]);

  const meta = (
    <div className={row ? 'pub-meta not-italic' : 'pub-meta flex flex-wrap items-center justify-between gap-2.5 pb-3.5 mb-4 border-b border-[var(--line)] not-italic'}>
      <div className="pub-meta-kind flex flex-wrap items-center gap-2 text-xs font-[var(--ui)] not-italic">
        <span className="font-semibold uppercase tracking-wider text-[var(--accent)] not-italic">
          {pub.type}
        </span>
        <span className="pub-meta-dot text-[var(--faint)]">·</span>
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
  );

  const text = (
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
                <span lang="bn" className={BN_TITLE}>
                  {pub.bilingualTitle.bn}
                </span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <span lang="bn" className={BN_TITLE}>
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

      <p className="text-base text-[var(--muted)] leading-relaxed font-[var(--body)] text-justify-body not-italic">
        {pub.desc}
      </p>
    </div>
  );

  const abstract = pub.abstract && (
    <>
      <p lang={pub.abstractLang} className="pub-abstract-text">{pub.abstract}</p>
      <p className="pub-abstract-note">{note}</p>
    </>
  );

  /* The abstract toggle and "Open Publication" share one row: the button sits on the right of the toggle (see .pub-actions). */
  const actions = (pub.abstract || pub.link) && (
    <div className={`pub-actions not-italic${pub.abstract ? ' has-abstract' : ''}`}>
      {pub.abstract && (row ? (
        <details className="pub-abstract">
          <summary className="pub-abstract-toggle">{label}</summary>
          {abstract}
        </details>
      ) : (
        <div className="pub-abstract">
          <button type="button" className="pub-abstract-toggle" aria-haspopup="dialog" onClick={openReader}>
            {label}
          </button>
          {/* A click on the dark area around the window lands on the dialog itself and closes it. */}
          <dialog
            ref={reader}
            className="pub-reader"
            aria-labelledby={readerTitle}
            onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
            onClose={release}
            onKeyDown={(e) => { if (SCROLL_KEYS.includes(e.key) && e.currentTarget.scrollHeight <= e.currentTarget.clientHeight) e.preventDefault(); }}
          >
            <div className="pub-reader-body">
              {/* The close button stays in the top corner while the text scrolls; the title scrolls away with the text. */}
              <div className="pub-reader-bar">
                <button type="button" className="pub-reader-close" aria-label="Close" onClick={() => reader.current?.close()}>
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <h3 id={readerTitle}>
                {pub.bilingualTitle ? <span lang="bn" className="font-['Noto_Sans_Bengali'] font-medium">{pub.bilingualTitle.bn}</span> : pub.title}
              </h3>
              {abstract}
            </div>
          </dialog>
        </div>
      ))}
      {pub.link && (
        <a href={pub.link} target="_blank" rel="noreferrer" className="pub-open-btn not-italic">
          <span className="not-italic">Open Publication</span>
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
    </div>
  );

  if (row) {
    return (
      <article className="pub-row group not-italic">
        {meta}
        <div>
          {text}
          {actions}
        </div>
      </article>
    );
  }
  return (
    <article
      className="border border-[var(--line)] rounded-2xl bg-[var(--panel)] px-5 py-4 sm:px-6 sm:py-5 md:px-7 hover:border-[var(--line-strong)] transition-colors duration-200 shadow-sm flex flex-col justify-between group not-italic"
    >
      <div>
        {meta}
        {text}
      </div>
      {actions}
    </article>
  );
}
