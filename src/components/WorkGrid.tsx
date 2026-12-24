import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { WorkItem } from '../data/siteData';

/** The picture box of a Selected Work card: the image, or a muted looping video when the card has one (the poster only if the visitor prefers reduced motion). */
function WorkMedia({ item }: { item: WorkItem }) {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(query).matches);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(query);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const mediaClass = 'w-full h-full object-cover object-top transform-gpu backface-hidden [image-rendering:auto] group-hover:scale-[1.02] transition-transform duration-300';
  if (item.video && !reduced) {
    return (
      <video className={mediaClass} autoPlay muted loop playsInline preload="metadata" poster={item.video.poster} aria-label={item.imgAlt}>
        {item.video.webm && <source src={item.video.webm} type="video/webm" />}
        <source src={item.video.mp4} type="video/mp4" />
      </video>
    );
  }
  return <img src={item.video ? item.video.poster : item.img} alt={item.imgAlt} className={mediaClass} loading="lazy" decoding="async" />;
}

function WorkCard({ item, number, wide, heading: Heading }: { item: WorkItem; number: number; wide: boolean; heading: 'h2' | 'h3' }) {
  return (
    <article
      className={`flex flex-col border border-[var(--line)] rounded-2xl bg-[var(--panel)] overflow-hidden shadow-sm hover:border-[var(--accent)] transition-all duration-200 group${wide ? ' md:col-span-2 lg:flex-row' : ''}`}
    >
      <div className={`aspect-[16/10] bg-[var(--panel-2)] overflow-hidden relative${wide ? ' lg:w-[56%] lg:shrink-0 lg:self-center' : ''}`}>
        <WorkMedia item={item} />
      </div>

      <div className={`p-6 flex-1 flex flex-col${wide ? ' lg:p-8 lg:justify-center' : ''}`}>
        <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[var(--faint)] font-semibold font-[var(--ui)] mb-2">
          <span className="min-w-0 break-words">{item.tag}</span>
          <span className="shrink-0 pl-2">{String(number).padStart(2, '0')}</span>
        </div>

        <Heading className="text-xl sm:text-2xl font-bold text-[var(--ink)] mb-2 leading-snug break-words">
          {item.title}
        </Heading>

        <p className={`text-sm text-[var(--muted)] leading-relaxed font-[var(--ui)] flex-1${wide ? ' lg:flex-none' : ''}`}>
          {item.desc}
        </p>

        {item.actions ? (
          <div className="mt-4 pt-4 border-t border-[var(--line)] flex flex-wrap items-center gap-3">
            {item.caseStudy && (
              <a href={`/work/${item.caseStudy}`} className="pub-open-btn">
                {item.caseStudyLabel ?? 'Read the case study'}
              </a>
            )}
            {item.actions.map((action) => (
              <a key={action.url} href={action.url} target="_blank" rel="noopener noreferrer" className="pub-open-btn">
                {action.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ))}
          </div>
        ) : (
        <div className="mt-4 pt-4 border-t border-[var(--line)] flex flex-wrap items-center gap-x-5 gap-y-3">
          {item.caseStudy && (
            <a href={`/work/${item.caseStudy}`} className="pub-open-btn">
              Read the case study
            </a>
          )}
          {item.link && (
            <a
              href={item.link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink)] hover:text-[var(--accent)] font-[var(--ui)] transition-colors"
            >
              {item.linkText || 'Open'}
              <ArrowRight className="w-4 h-4 text-[var(--accent)]" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
        </div>
        )}
      </div>
    </article>
  );
}

/** Project cards, two in a row from tablet width up. With an odd number the first card takes a whole row, so the last row is never half empty. */
export function WorkGrid({ items, heading = 'h3' }: { items: WorkItem[]; heading?: 'h2' | 'h3' }) {
  const odd = items.length > 1 && items.length % 2 === 1;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      {items.map((item, idx) => (
        <WorkCard key={item.title} item={item} number={idx + 1} wide={odd && idx === 0} heading={heading} />
      ))}
    </div>
  );
}
