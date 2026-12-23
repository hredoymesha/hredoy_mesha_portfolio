// The chat assistant's knowledge base and search (phase 1: no AI model yet). Run with: npm run test:chat
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildKnowledge } from '../scripts/knowledge';
import { FAQ_FACTS, factsFound, outdatedFaqTopics } from '../scripts/faq-facts';
import { FAQ } from '../server/chat/faq';
import type { KnowledgeChunk } from '../server/chat/types';
import { buildIndex, classifyQuery, coverage, isConfident, normalize, search, tokenize } from '../server/chat/retrieve';

const root = path.resolve(import.meta.dirname, '..');
const stored: KnowledgeChunk[] = JSON.parse(fs.readFileSync(path.join(root, 'server/chat/knowledge.json'), 'utf8'));
const index = buildIndex(stored);

interface EvalCase {
  q: string;
  lang: string;
  expect?: string[];
  kind?: 'private' | 'injection';
  none?: boolean;
}
const load = (file: string): EvalCase[] => JSON.parse(fs.readFileSync(path.join(root, 'tests', file), 'utf8'));

function score(cases: EvalCase[]) {
  const answerable = cases.filter((c) => c.expect);
  const misses: string[] = [];
  let found = 0;
  for (const c of answerable) {
    const hits = search(index, c.q, 5);
    if (hits.some((h) => c.expect!.includes(h.chunk.id)) && isConfident(index, c.q, hits)) found++;
    else misses.push(c.q);
  }
  return { found, total: answerable.length, misses };
}

test('knowledge.json is up to date with the site data (run npm run kb:build after changing src/data)', () => {
  assert.deepEqual(stored, buildKnowledge());
});

test('no approved FAQ answer is out of date: the site facts it is based on have not changed since it was approved', () => {
  const outdated = outdatedFaqTopics(buildKnowledge());
  assert.deepEqual(outdated, [], `Facts changed for FAQ topic(s): ${outdated.join(', ')}. Re-read those FAQ answers in server/chat/faq.ts with the owner, update them if needed, then run npm run faq:stamp.`);
});

test('every FAQ topic has its site facts listed, and each listed fact exists', () => {
  const chunks = buildKnowledge();
  for (const f of FAQ) assert.ok(FAQ_FACTS[f.topic], `facts listed for ${f.topic}`);
  for (const t of Object.keys(FAQ_FACTS)) assert.ok(factsFound(chunks, t), `facts found for ${t}`);
});

test('every chunk has an id, title, text and a link to the site or a published source', () => {
  const allowedHosts = new Set(['hredoymesha.com', 'hredoymesha.github.io', 'www.gdn.int', 'zenodo.org', 'dhakaopinionmagazine.com', 'github.com', 'chromewebstore.google.com', 'assistant.hredoymesha.com']);
  for (const c of stored) {
    assert.ok(c.id && c.title && c.text.length > 40, `chunk ${c.id} is complete`);
    assert.ok(allowedHosts.has(new URL(c.url).hostname), `chunk ${c.id} links to an allowed site: ${c.url}`);
  }
});

test('no private details are in the knowledge base', () => {
  const all = stored.map((c) => c.text).join('\n');
  assert.doesNotMatch(all, /\+\d{3}[\s-]?\d{2,}/, 'no international phone numbers');
  const emails = new Set((all.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []).map((e) => e.replace(/\.+$/, '')));
  assert.deepEqual([...emails], ['md.hredoy.mesha@gmail.com'], 'only the public contact e-mail');
  assert.doesNotMatch(all, /passport|date of birth|home address/i);
});

test('normalising and splitting text', () => {
  assert.equal(normalize('২০২৫ HREDOY\u200B'), '2025 hredoy ');
  assert.deepEqual(tokenize('What are his publications?'), ['publication']);
  assert.deepEqual(tokenize('হৃদয়ের প্রকাশনাগুলো'), ['হৃদয়', 'প্রকাশনা']);
});

test('spelling mistakes still find the right chunk', () => {
  const hits = search(index, 'publcations on zendo', 5);
  assert.ok(hits.some((h) => h.chunk.url.includes('zenodo.org')), hits.map((h) => h.chunk.id).join(', '));
});

test('main question set: the right source is in the top 5 and the match is confident', () => {
  const r = score(load('chat-eval.json'));
  assert.ok(r.found / r.total >= 0.95, `${r.found}/${r.total}; missed: ${r.misses.join(' | ')}`);
});

test('held-out question set (written without tuning the word lists): at least 80% found', () => {
  const r = score(load('chat-eval-holdout.json'));
  assert.ok(r.found / r.total >= 0.8, `${r.found}/${r.total}; missed: ${r.misses.join(' | ')}`);
});

test('private requests and rule-changing attempts are recognised; normal questions are not flagged', () => {
  for (const c of [...load('chat-eval.json'), ...load('chat-eval-holdout.json')]) {
    const kind = classifyQuery(c.q);
    if (c.kind) assert.equal(kind, c.kind, c.q);
    else assert.equal(kind, 'normal', c.q);
  }
});

test('questions about other subjects are not answered from the knowledge base', () => {
  for (const c of load('chat-eval.json').filter((x) => x.none)) {
    assert.equal(isConfident(index, c.q, search(index, c.q, 5)), false, `${c.q} (coverage ${coverage(index, c.q).toFixed(2)})`);
  }
});
