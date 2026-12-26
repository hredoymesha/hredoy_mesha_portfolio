import { useEffect, type ReactNode } from 'react';
import { siteData } from '../data/siteData';
import { ChatWidget } from './ChatWidget';
import { CiteCraftPanel } from './CiteCraftPanel';
import { PublicationCard } from './PublicationCard';
import { rememberScroll } from './scrollMemory';
import { SkipLink, SkipTarget } from './SkipLink';
import { WorkGrid } from './WorkGrid';

/** The frame of these pages: the link at the top goes back to the section of the home page, the one at the bottom to its start.
 * The browser titles and descriptions are in server/pageMeta.ts. */
function ListPage({ title, back, children }: { title: string; back: 'work' | 'research'; children: ReactNode }) {
  useEffect(() => rememberScroll(window.location.pathname), []);
  return (
    <div className="cs-page">
      <SkipLink />
      <header className="cs-header">
        <div className={`wrap cs-header-inner${back === 'research' ? ' has-long-link' : ''}`}>
          <a className="cs-brand" href="/">Hredoy <span>Mesha</span></a>
          {back === 'work' ? (
            <a className="cs-back" href="/#work">Back to Selected Work</a>
          ) : (
            <a className="cs-back" href="/#research">Publications<span className="cs-back-rest"> &amp; Research</span></a>
          )}
        </div>
      </header>
      <main className="wrap cs-main list-page">
        <SkipTarget />
        <h1 className="text-3xl md:text-4xl font-bold">{title}</h1>
        {children}
      </main>
      <footer className="cs-footer">
        <div className="wrap">
          <a href="/">Back to Home</a>
        </div>
      </footer>
      <ChatWidget />
    </div>
  );
}

/** Every project, shown at /work. */
export function AllWorkPage() {
  return (
    <ListPage title="All Work" back="work">
      <WorkGrid items={siteData.work} heading="h2" />
    </ListPage>
  );
}

/** Every publication, shown at /publications. An item with a link can be read online; one without is still being written. */
export function AllPublicationsPage() {
  const groups = [
    { name: 'Published online', items: siteData.publications.filter((p) => p.link) },
    { name: 'In progress', items: siteData.publications.filter((p) => !p.link) }
  ].filter((g) => g.items.length > 0);
  return (
    <ListPage title="All Publications &amp; Research" back="research">
      {groups.map((group) => (
        <section key={group.name}>
          <h2 className="text-xl md:text-2xl font-bold">{group.name}</h2>
          <div className="pub-rows">
            {group.items.map((pub) => (
              <PublicationCard key={pub.title} pub={pub} layout="row" />
            ))}
          </div>
        </section>
      ))}
    </ListPage>
  );
}

/** The citation tool, shown at /citecraft. */
export function CiteCraftPage() {
  return (
    <ListPage title="CiteCraft" back="research">
      <CiteCraftPanel />
    </ListPage>
  );
}
