// Page titles and descriptions for the pages other than the home page. The server writes them into the HTML it sends,
// so link previews and crawlers that do not run JavaScript see the right page. tests/server.test.ts checks that
// this list matches src/data/caseStudies.ts (the server image does not contain src/).
const SITE = 'https://hredoymesha.com';

export const CASE_STUDY_META: Record<string, { title: string; description: string; picture: string }> = {
  '/work/devforge': {
    title: 'DevForge: Web Dev Workbench',
    description:
      'Case study: DevForge, a privacy-first Chrome extension (Manifest V3) that inspects, edits, audits and exports web interfaces. Everything runs locally in the browser.',
    picture: 'devforge-v2.jpg'
  },
  '/work/retail-operations-dashboard': {
    title: 'Retail Operations Dashboard',
    description:
      'Case study: an Excel retail operations dashboard on three years of synthetic data, with contribution margin, a margin bridge, reorder planning and customer cohorts, checked against Python.',
    picture: 'retail-operations-dashboard.png'
  },
  '/work/fundraising-kpi-analysis': {
    title: 'Fundraising KPI Analysis',
    description:
      'Case study: f2f_kpi, a Python toolkit that turns fundraising activity logs into KPI reports, with data checks, location planning tiers, an Excel report and a web app. Built and tested on sample data.',
    picture: 'fundraising-kpi-analysis.jpg'
  },
  '/work/erp-bd': {
    title: 'ERP BD',
    description:
      'ERP BD case study: Bangla and English business software for Bangladesh. Website builder built, app builder in development, AI assistant planned.',
    picture: 'erp-bd.jpg'
  }
};

/** The pages that list everything, and the citation tool. The site's own picture is used when their links are shared. */
export const LIST_PAGE_META: Record<string, { title: string; description: string }> = {
  '/work': {
    title: 'All Work',
    description: 'All projects by MD Hredoy Mesha, with case studies: business software, a browser extension, an Android and web app, and data and KPI tools.'
  },
  '/publications': {
    title: 'All Publications & Research',
    description: 'All publications and research by MD Hredoy Mesha: working papers, reports, preprints and articles, and the studies still in progress.'
  },
  '/citecraft': {
    title: 'CiteCraft',
    description: 'CiteCraft builds citations and a bibliography from your own source details, in APA, MLA, Chicago, IEEE and Vancouver style.'
  }
};

const escapeAttr = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Replaces one head tag if it is there; the function form of replace keeps "$" in the text from being read as a pattern. */
function replaceTag(html: string, pattern: RegExp, tag: string): string {
  return html.replace(pattern, () => tag);
}

const metaContent = (attr: 'name' | 'property', key: string) => new RegExp(`<meta ${attr}="${key}" content="[^"]*"\\s*/?>`);

/** Writes a page's own title, description and address into the head. Link previews show `shortTitle`, without the "Case study" part. */
function pageHead(html: string, pagePath: string, title: string, shortTitle: string, text: string): string {
  const url = `${SITE}${pagePath}`;
  const description = escapeAttr(text);
  let out = html;
  out = replaceTag(out, /<title>[\s\S]*?<\/title>/, `<title>${escapeAttr(title)}</title>`);
  out = replaceTag(out, metaContent('name', 'description'), `<meta name="description" content="${description}" />`);
  out = replaceTag(out, /<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${url}" />`);
  out = replaceTag(out, metaContent('property', 'og:url'), `<meta property="og:url" content="${url}" />`);
  out = replaceTag(out, metaContent('property', 'og:title'), `<meta property="og:title" content="${escapeAttr(shortTitle)}" />`);
  out = replaceTag(out, metaContent('property', 'og:description'), `<meta property="og:description" content="${description}" />`);
  out = replaceTag(out, metaContent('name', 'twitter:title'), `<meta name="twitter:title" content="${escapeAttr(shortTitle)}" />`);
  out = replaceTag(out, metaContent('name', 'twitter:description'), `<meta name="twitter:description" content="${description}" />`);
  return out;
}

export function listPageHead(html: string, pagePath: string): string {
  const meta = LIST_PAGE_META[pagePath];
  return meta ? pageHead(html, pagePath, `${meta.title} · MD Hredoy Mesha`, meta.title, meta.description) : html;
}

/** The same title and description wording the case-study page sets in the browser (src/components/CaseStudyPage.tsx). */
export function caseStudyHead(html: string, pagePath: string): string {
  const meta = CASE_STUDY_META[pagePath];
  if (!meta) return html;
  const image = `${SITE}/share/${meta.picture}`;
  const imageAlt = escapeAttr(`${meta.title}, a case study by MD Hredoy Mesha`);
  let out = pageHead(html, pagePath, `${meta.title} · Case study · MD Hredoy Mesha`, meta.title, meta.description);
  out = replaceTag(out, metaContent('property', 'og:image'), `<meta property="og:image" content="${image}" />`);
  out = replaceTag(out, metaContent('property', 'og:image:alt'), `<meta property="og:image:alt" content="${imageAlt}" />`);
  out = replaceTag(out, metaContent('name', 'twitter:image'), `<meta name="twitter:image" content="${image}" />`);
  return out;
}

/**
 * Head of the "page not found" answer: its own title, kept out of search results, no canonical address of the home page,
 * and link-preview tags that say the page is missing instead of repeating the home page's name and address.
 * The preview picture stays the site's own picture.
 */
export function notFoundHead(html: string): string {
  const title = 'Page not found · Hredoy Mesha';
  const description = 'This page does not exist.';
  let out = html;
  out = replaceTag(out, /<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);
  out = replaceTag(out, metaContent('name', 'description'), `<meta name="description" content="${description}" />`);
  out = replaceTag(out, /[ \t]*<link rel="canonical" href="[^"]*"\s*\/?>\r?\n?/, '');
  out = replaceTag(out, /[ \t]*<meta property="og:url" content="[^"]*"\s*\/?>\r?\n?/, '');
  out = replaceTag(out, metaContent('property', 'og:title'), `<meta property="og:title" content="${title}" />`);
  out = replaceTag(out, metaContent('property', 'og:description'), `<meta property="og:description" content="${description}" />`);
  out = replaceTag(out, metaContent('name', 'twitter:title'), `<meta name="twitter:title" content="${title}" />`);
  out = replaceTag(out, metaContent('name', 'twitter:description'), `<meta name="twitter:description" content="${description}" />`);
  out = replaceTag(out, /<\/head>/, '<meta name="robots" content="noindex" />\n  </head>');
  return out;
}
