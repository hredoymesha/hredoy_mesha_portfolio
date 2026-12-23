// Last check on what the answer model writes: only links that the site's own facts contain (or pages of the site) and
// only the public contact e-mail may reach the visitor. Anything else, such as a made-up link, is removed.

export const PUBLIC_EMAIL = 'md.hredoy.mesha@gmail.com';
const SITE_HOSTS = new Set(['hredoymesha.com', 'www.hredoymesha.com']);

const URL_RE = /\bhttps?:\/\/[^\s<>()"'`]+|\bwww\.[^\s<>()"'`]+/gi;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Punctuation that often follows a link in a sentence and is not part of it.
const TRAILING = /[.,;:!?।)\]}'"]+$/;

/** Collects every link that appears in the given texts (facts, FAQ answers, chunk addresses). */
export function collectLinks(texts: string[]): Set<string> {
  const links = new Set<string>();
  for (const t of texts) for (const m of t.match(URL_RE) ?? []) links.add(clean(m.replace(TRAILING, '')));
  return links;
}

function clean(url: string): string {
  return url.replace(/\/+$/, '').toLowerCase();
}

function siteLink(url: string): boolean {
  try {
    const u = new URL(url.startsWith('http') ? url : `https://${url}`);
    return u.protocol === 'https:' && SITE_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

/** Removes links that are not allowed and e-mail addresses other than the public one. Works on finished text. */
// His Bengali name is "হৃদয় মিশা". An ending belongs after "মিশা" (হৃদয় মিশার, হৃদয় মিশাকে), never after "হৃদয়":
// "হৃদয়ের মিশাকে" becomes "হৃদয় মিশাকে". "হৃদয় মেশা" becomes "হৃদয় মিশা". (য় may come as one letter or as য + ়.)
const NAME_HEAD = 'হৃদ(?:য\u09BC|\u09DF)';
const WRONG_NAME = new RegExp(`${NAME_HEAD}(?:ের|র|কে|ে)?(\\s+)(?:মিশা|মেশা)`, 'g');
const NAME_START = new RegExp(`(^|\\s)${NAME_HEAD}\\S*\\s+$`);
// The last name alone, spelt "মেশা" (also "মেশার", "মেশাকে"), becomes "মিশা". Whole words only: "মেশানো" stays.
const WRONG_LAST = /(^|[^\u0980-\u09FF])মেশা(র|কে|ই|ও)?(?![\u0980-\u09FF])/g;
export function fixName(text: string): string {
  return text
    .replace(WRONG_NAME, (_m, space: string) => `হৃদয়${space}মিশা`)
    .replace(WRONG_LAST, (_m, before: string, ending = '') => `${before}মিশা${ending}`);
}

export function sanitize(text: string, allowed: Set<string>): string {
  return fixName(text)
    .replace(URL_RE, (m) => {
      const tail = m.match(TRAILING)?.[0] ?? '';
      const url = tail ? m.slice(0, -tail.length) : m;
      return allowed.has(clean(url)) || siteLink(url) ? m : tail.replace(/[)\]}]/g, '');
    })
    .replace(EMAIL_RE, (m) => (m.toLowerCase() === PUBLIC_EMAIL ? m : ''))
    .replace(/[ \t]{2,}/g, ' ');
}

/**
 * Sanitizes a streamed answer piece by piece. Text is only let through up to the last space, so a link or an e-mail
 * address is always checked as a whole, never cut in the middle between two pieces.
 */
export class StreamSanitizer {
  private buffer = '';
  constructor(private allowed: Set<string>) {}

  push(piece: string): string {
    this.buffer += piece;
    let cut = Math.max(this.buffer.lastIndexOf(' '), this.buffer.lastIndexOf('\n'));
    if (cut < 0) return '';
    // The first half of his name waits for the next word, so a wrong form of the name is always fixed as a whole.
    const tail = this.buffer.slice(0, cut + 1).match(NAME_START);
    if (tail) cut = (tail.index ?? 0) + tail[1].length - 1;
    if (cut < 0) return '';
    const ready = this.buffer.slice(0, cut + 1);
    this.buffer = this.buffer.slice(cut + 1);
    return sanitize(ready, this.allowed);
  }

  end(): string {
    const rest = sanitize(this.buffer, this.allowed);
    this.buffer = '';
    return rest;
  }
}
