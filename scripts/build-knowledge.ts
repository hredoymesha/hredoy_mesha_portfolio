// Writes server/chat/knowledge.json from the site's data files. Run with: npm run kb:build
// The server image does not contain src/, so the generated file is committed; tests/chat.test.ts checks it is up to date.
import fs from 'node:fs';
import path from 'node:path';
import { buildKnowledge } from './knowledge';

const out = path.resolve(import.meta.dirname, '../server/chat/knowledge.json');
const chunks = buildKnowledge();
fs.writeFileSync(out, JSON.stringify(chunks, null, 2) + '\n');
console.log(`Wrote ${chunks.length} chunks to ${path.relative(process.cwd(), out)}`);
