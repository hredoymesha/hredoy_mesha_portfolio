// Which site facts each FAQ answer is based on. The answers are fixed text, so when one of these facts changes
// (a new job, a new publication), the answer may be out of date: tests/chat.test.ts then names the FAQ topic to re-read.
// After re-reading the answer (and changing it if needed), run: npm run faq:stamp
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { KnowledgeChunk } from '../server/chat/types';

export const FAQ_FACTS: Record<string, string[]> = {
  who: ['profile', 'about', 'intro-bn'],
  contact: ['contact'],
  cv: ['cv'],
  research: ['research-interests'],
  publications: ['publication-*'],
  experience: ['experience-*'],
  education: ['education-*'],
  skills: ['skills-*'],
  projects: ['work-*', 'project-*'],
  location: ['profile'],
  hiring: ['profile']
};

export const STAMPS_FILE = path.resolve(import.meta.dirname, '../server/chat/faq-stamps.json');

const matches = (id: string, pattern: string) => (pattern.endsWith('*') ? id.startsWith(pattern.slice(0, -1)) : id === pattern);

/** A short fingerprint of the facts behind one FAQ topic. It changes when any of those facts changes, appears or goes. */
export function factStamp(chunks: KnowledgeChunk[], topic: string): string {
  const used = chunks.filter((c) => FAQ_FACTS[topic].some((p) => matches(c.id, p))).sort((a, b) => a.id.localeCompare(b.id));
  const text = used.map((c) => `${c.id}\n${c.title}\n${c.text}`).join('\n\n');
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 16);
}

export function allStamps(chunks: KnowledgeChunk[]): Record<string, string> {
  return Object.fromEntries(Object.keys(FAQ_FACTS).map((t) => [t, factStamp(chunks, t)]));
}

/** FAQ topics whose facts changed since the answers were last checked. */
export function outdatedFaqTopics(chunks: KnowledgeChunk[]): string[] {
  const saved: Record<string, string> = JSON.parse(fs.readFileSync(STAMPS_FILE, 'utf8'));
  const now = allStamps(chunks);
  return Object.keys(now).filter((t) => saved[t] !== now[t]);
}

export function factsFound(chunks: KnowledgeChunk[], topic: string): boolean {
  return FAQ_FACTS[topic].every((p) => chunks.some((c) => matches(c.id, p)));
}
