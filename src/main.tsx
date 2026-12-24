import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {NotFound} from './components/NotFound.tsx';
import {CaseStudyPage} from './components/CaseStudyPage.tsx';
import {AllPublicationsPage, AllWorkPage, CiteCraftPage} from './components/ListPages.tsx';
import {findCaseStudy} from './data/caseStudies.ts';
import './index.css';

// Pages: the home page, all projects (/work), all publications (/publications), the citation tool (/citecraft), one case-study page
// for each project that has one (/work/<slug>), and a "page not found" screen for anything else.
const path = window.location.pathname.replace(/\/+$/, '') || '/';
const slug = path.startsWith('/work/') ? path.slice('/work/'.length) : '';
const study = slug ? findCaseStudy(slug) : undefined;

function page() {
  if (path === '/' || path === '/index.html') return <App />;
  if (path === '/work') return <AllWorkPage />;
  if (path === '/publications') return <AllPublicationsPage />;
  if (path === '/citecraft') return <CiteCraftPage />;
  return study ? <CaseStudyPage study={study} /> : <NotFound />;
}

createRoot(document.getElementById('root')!).render(page());
