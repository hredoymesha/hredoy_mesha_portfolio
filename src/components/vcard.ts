/** The people-card file ("Save contact card"). It follows vCard 3.0: lines end with CRLF and text values escape \ , ; and line breaks. */

export interface VCardPerson {
  name: string;
  role: string;
  email: string;
  linkedin: string;
  github: string;
  orcid: string;
}

const escapeText = (value: string) =>
  value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');

export function buildVCard(p: VCardPerson): string {
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'N:Mesha;MD Hredoy;;;',
    `FN:${escapeText(p.name)}`,
    `TITLE:${escapeText(p.role)}`,
    `EMAIL;TYPE=INTERNET:${p.email}`,
    'ADR;TYPE=home:;;;Helsinki;;;Finland',
    'ADR;TYPE=home:;;;Dhaka;;;Bangladesh',
    `URL:${p.linkedin}`,
    `URL:${p.github}`,
    `URL:${p.orcid}`,
    'END:VCARD'
  ];
  return lines.join('\r\n') + '\r\n';
}
