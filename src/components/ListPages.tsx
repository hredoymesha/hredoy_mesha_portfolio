import { useEffect, type ReactNode } from 'react';
import { siteData } from '../data/siteData';
import { ChatWidget } from './ChatWidget';
import { PublicationCard } from './PublicationCard';
import { rememberScroll } from './scrollMemory';
import { SkipLink, SkipTarget } from './SkipLink';
import { WorkGrid } from './WorkGrid';

/** The frame of the two list pages. Their titles and descriptions are in server/pageMeta.ts. */
function ListPage({ title, home, children }: { title: string; home: string; children: ReactNode }) {
  useEffect(() => rememberScroll(window.location.pathname), []);
  return (
    <div className="cs-page">
      <SkipLink />
      <header className="cs-header">
        <div className="wrap cs-header-inner">
          <a className="cs-brand" href="/">Hredoy <span>Mesha</span></a>
          <a className="cs-back" href={home}>Back to Home</a>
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
    <ListPage title="All Work" home="/#work">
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
    <ListPage title="All Publications &amp; Research" home="/#research">
      {groups.map((group) => (
        <section key={group.name}>
          <h2 className="text-xl md:text-2xl font-bold">{group.name}</h2>
          <div className="grid grid-cols-1 gap-6">
            {group.items.map((pub) => (
              <PublicationCard key={pub.title} pub={pub} />
            ))}
          </div>
        </section>
      ))}
    </ListPage>
  );
}
