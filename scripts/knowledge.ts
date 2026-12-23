// Builds the chat assistant's knowledge base from the site's own data files. Every chunk is one fact group that a
// visitor can see on the site, with the page address it came from, so an answer can always point to its source.
// Only public, published content goes in. Nothing here is personal beyond what the site already shows.
// This lives in scripts/ because the server image has no src/; the server reads the generated server/chat/knowledge.json.
import { siteData } from '../src/data/siteData';
import { caseStudies } from '../src/data/caseStudies';
import type { KnowledgeChunk } from '../server/chat/types';

const SITE = 'https://hredoymesha.com';

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);

const join = (...parts: Array<string | undefined | false>) => parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

export function buildKnowledge(): KnowledgeChunk[] {
  const d = siteData;
  const p = d.profile;
  const who = p.name;
  const chunks: KnowledgeChunk[] = [];
  const add = (c: KnowledgeChunk) => chunks.push(c);

  add({
    id: 'profile',
    title: `${who}: ${p.role}`,
    section: 'About',
    lang: 'en',
    text: join(`${who} is a ${p.role}, based between ${p.bases.join(' and ')}.`, p.summary, p.availability),
    url: `${SITE}/#top`
  });
  add({
    id: 'contact',
    title: `How to contact ${who}`,
    section: 'Contact',
    lang: 'en',
    text: join(
      `${who} can be contacted through the contact form on the site, or by e-mail at ${p.links.email}.`,
      `Profiles: LinkedIn ${p.links.linkedin}, GitHub ${p.links.github}, ORCID ${p.links.orcid}.`,
      'Visitors can also send an anonymous note through the same form.'
    ),
    url: `${SITE}/#contact`
  });
  add({
    id: 'cv',
    title: `${who}'s CV`,
    section: 'CV',
    lang: 'en',
    text: join(
      `${who} has a ${p.cv.map((c) => c.label).join(' and an ')}. Both open in Google Drive.`,
      p.cvNote,
      'A CV can also be requested with the "Request a CV by form" form on the home page.'
    ),
    url: `${SITE}/#top`
  });
  add({
    id: 'about',
    title: `About ${who}`,
    section: 'About',
    lang: 'en',
    text: join(...d.about.paragraphs),
    url: `${SITE}/#about`
  });
  add({
    id: 'research-interests',
    title: `${who}'s research interests`,
    section: 'About',
    lang: 'en',
    text: join(`Research interests of ${who}:`, d.about.interests.join('; ') + '.'),
    url: `${SITE}/#about`
  });
  add({
    id: 'intro-bn',
    title: `${who} সম্পর্কে (বাংলা)`,
    section: 'About',
    lang: 'bn',
    text: join(...d.introBn.summary, ...d.introBn.aboutParagraphs),
    url: `${SITE}/#about`
  });
  d.pillars.forEach((x) =>
    add({ id: `focus-${slug(x.title)}`, title: x.title, section: 'Focus areas', lang: 'en', text: join(`${who}: ${x.title}.`, x.text), url: `${SITE}/#top` })
  );

  d.publications.forEach((x) =>
    add({
      id: `publication-${slug(x.title)}`,
      title: x.title,
      section: 'Research and publications',
      lang: x.abstractLang === 'bn' ? 'bn' : 'en',
      text: join(
        `${x.type} by ${who} (${x.year}): ${x.title}.`,
        x.bilingualTitle ? `${x.bilingualTitle.bn} / ${x.bilingualTitle.en}.` : undefined,
        x.desc,
        x.doi ? `DOI: ${x.doi}.` : undefined,
        x.abstract
      ),
      url: x.link || `${SITE}/#research`
    })
  );

  d.experience.forEach((x) =>
    add({
      id: `experience-${slug(`${x.role} ${x.org}`)}`,
      title: `${x.role}, ${x.org}`,
      section: 'Experience',
      lang: 'en',
      text: join(`${who} worked as ${x.role} at ${x.org}, ${x.place}, ${x.when}.`, x.impact, ...x.points),
      url: `${SITE}/#experience`
    })
  );
  d.personalExperience.forEach((x) =>
    add({
      id: `personal-${slug(x.title).replace(/^personal-/, '')}`,
      title: x.title,
      section: 'Experience',
      lang: 'en',
      text: join(`Personal, self-directed experience of ${who}: ${x.title}.`, ...x.points),
      url: `${SITE}/#experience`
    })
  );

  d.work.forEach((x) =>
    add({
      id: `work-${slug(x.title)}`,
      title: x.title,
      section: 'Selected work',
      lang: 'en',
      text: join(`Project by ${who}: ${x.title} (${x.tag}).`, x.desc),
      url: x.caseStudy ? `${SITE}/work/${x.caseStudy}` : x.link || x.actions?.[0]?.url || `${SITE}/#work`
    })
  );
  caseStudies.forEach((cs) => {
    add({
      id: `case-${cs.slug}`,
      title: `${cs.title}: case study`,
      section: 'Case study',
      lang: 'en',
      text: join(`Case study by ${who}: ${cs.title} (${cs.tag}).`, cs.summary),
      url: `${SITE}/work/${cs.slug}`
    });
    cs.sections.forEach((s) =>
      add({
        id: `case-${cs.slug}-${slug(s.heading)}`,
        title: `${cs.title}: ${s.heading}`,
        section: 'Case study',
        lang: 'en',
        text: join(`${cs.title}, ${s.heading}.`, ...(s.paragraphs ?? []), ...(s.bullets ?? [])),
        url: `${SITE}/work/${cs.slug}`
      })
    );
  });

  d.skills.forEach((x) =>
    add({
      id: `skills-${slug(x.title)}`,
      title: `Skills: ${x.title}`,
      section: 'Skills',
      lang: 'en',
      text: join(`${who}'s skills in ${x.title}:`, x.items.map((i) => (i.level ? `${i.name} (${i.level})` : i.name)).join(', ') + '.'),
      url: `${SITE}/#skills`
    })
  );

  d.education.degrees.forEach((x) =>
    add({
      id: `education-${slug(`${x.level} ${x.org}`)}`,
      title: `${x.title}, ${x.org}`,
      section: 'Education',
      lang: 'en',
      text: join(`${who} studied for a ${x.level}: ${x.title} at ${x.org}, ${x.place}, ${x.when}.`, x.about, x.achievement),
      url: `${SITE}/#education`
    })
  );
  // Only the first activity is shown on the site, so only that one is used here.
  const act = d.education.activities[0];
  if (act) {
    add({
      id: `activity-${slug(`${act.role} ${act.org}`)}`,
      title: `${act.role}, ${act.org}`,
      section: 'Education',
      lang: 'en',
      text: join(`${who} was ${act.role} at ${act.org}, ${act.when}.`, act.desc),
      url: `${SITE}/#education`
    });
  }
  const pr = d.education.project;
  add({
    id: `project-${slug(pr.title)}`,
    title: `${pr.title}: ${pr.fullTitle}`,
    section: 'Education',
    lang: 'en',
    text: join(`${who} was ${pr.role} of ${pr.title} (${pr.fullTitle}), ${pr.org}, ${pr.when}.`, pr.desc, pr.awards.length ? `Awards: ${pr.awards.join('; ')}.` : undefined),
    url: pr.link || `${SITE}/#education`
  });

  const ids = new Set<string>();
  for (const c of chunks) {
    if (ids.has(c.id)) throw new Error(`Duplicate knowledge id: ${c.id}`);
    ids.add(c.id);
  }
  return chunks;
}
