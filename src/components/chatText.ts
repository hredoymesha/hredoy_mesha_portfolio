// The chat shows sources as buttons under each answer, so web addresses are left out of the answer text itself
// (owner's choice, 2026-12-20). E-mail addresses stay.
const URL = String.raw`https?:\/\/[^\s<>()"']+[^\s<>()"'.,;:!?।]`;

const LEAD_IN = new RegExp(String.raw`\s*\b(?:see|visit|read more at|more (?:details|information) (?:at|on)|details at)\s+(?:${URL})(?:\s+for (?:more )?details)?\s*([.।])?`, 'gi');
const BN_BEFORE = new RegExp(String.raw`\s*বিস্তারিত(?:\s+জানতে)?\s+(?:দেখুন|দেখতে পারেন)\s*:?\s*(?:${URL})\s*[।.]?`, 'g');
const BN_AFTER = new RegExp(String.raw`\s*(?:${URL})\s*(?:-?এ)?\s*বিস্তারিত(?:\s+তথ্য)?\s+(?:দেখুন|পাবেন|দেখতে পারেন)\s*[।.]?`, 'g');
const BARE = new RegExp(String.raw`\s*\(?(?:${URL})\)?`, 'g');

/** Answer text without web addresses, with the sentence around them tidied up. */
export function withoutLinks(text: string): string {
  return text
    .replace(LEAD_IN, (_m, end) => (end ? '' : ''))
    .replace(BN_BEFORE, '')
    .replace(BN_AFTER, '')
    .replace(BARE, '')
    .replace(/\s+(?:at|on|via|here)(?=\s*[.।])/gi, '')
    .replace(/\s+([,.;:!?।])/g, '$1')
    .replace(/([,;:])(?=[.।])/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
