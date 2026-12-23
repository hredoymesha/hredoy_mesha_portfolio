// Saves the current fingerprints of the facts behind the FAQ answers. Run only after the owner has re-read and approved
// the FAQ answers for the topics the test named. Run with: npm run faq:stamp
import fs from 'node:fs';
import path from 'node:path';
import { buildKnowledge } from './knowledge';
import { allStamps, STAMPS_FILE } from './faq-facts';

fs.writeFileSync(STAMPS_FILE, JSON.stringify(allStamps(buildKnowledge()), null, 2) + '\n');
console.log(`Saved FAQ fact stamps to ${path.relative(process.cwd(), STAMPS_FILE)}`);
