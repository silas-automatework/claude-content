/**
 * Unreacted Briefs Scanner
 *
 * Scans an inbox subdirectory for markdown briefs with `reaction_written: false`
 * and prints a sorted summary (highest score first).
 *
 * Usage:
 *   tsx pipelines/_shared/unreacted.ts twitter
 *   tsx pipelines/_shared/unreacted.ts reddit
 *   tsx pipelines/_shared/unreacted.ts rss
 *   tsx pipelines/_shared/unreacted.ts twitter --json
 */

import * as fs from 'fs';
import * as path from 'path';
import matter from 'gray-matter';

const sources = ['twitter', 'reddit', 'rss'] as const;
type Source = typeof sources[number];

const args = process.argv.slice(2);
const source = args.find(a => sources.includes(a as Source)) as Source | undefined;
const jsonOutput = args.includes('--json');

if (!source) {
  console.error(`Usage: tsx pipelines/_shared/unreacted.ts <twitter|reddit|rss> [--json]`);
  process.exit(1);
}

const INBOX_DIR = process.env['INBOX_DIR'] || path.join(process.cwd(), 'inbox');
const SOURCE_DIR = path.join(INBOX_DIR, source);

interface UnreactedBrief {
  file: string;
  date: string;
  url: string;
  score: number;
  scoring_breakdown: string;
  meta: Record<string, any>;
  body: string;
}

function scanUnreacted(): UnreactedBrief[] {
  if (!fs.existsSync(SOURCE_DIR)) {
    console.error(`Directory not found: ${SOURCE_DIR}`);
    process.exit(1);
  }

  const files = fs.readdirSync(SOURCE_DIR)
    .filter(f => f.endsWith('.md'))
    .sort()
    .reverse();

  const unreacted: UnreactedBrief[] = [];

  for (const file of files) {
    const filepath = path.join(SOURCE_DIR, file);
    const content = fs.readFileSync(filepath, 'utf-8');
    const { data, content: body } = matter(content);

    if (data['reaction_written'] === true) continue;
    if (data['status'] === 'used') continue;

    const score = typeof data['score'] === 'number'
      ? data['score']
      : typeof data['rating'] === 'number'
        ? data['rating']
        : 0;

    const rawDate = data['date'];
    const dateStr = rawDate instanceof Date
      ? rawDate.toISOString().split('T')[0]
      : (rawDate || '');

    unreacted.push({
      file,
      date: dateStr,
      url: data['url'] || '',
      score,
      scoring_breakdown: data['scoring_breakdown'] || '',
      meta: data,
      body: body.trim(),
    });
  }

  return unreacted;
}

function printSummary(briefs: UnreactedBrief[]): void {
  if (jsonOutput) {
    console.log(JSON.stringify(briefs, null, 2));
    return;
  }

  console.log(`=== Unreacted ${source} briefs (${briefs.length}) ===\n`);

  if (briefs.length === 0) {
    console.log('No unreacted briefs found.');
    return;
  }

  const sorted = [...briefs].sort((a, b) => b.score - a.score);

  for (const brief of sorted) {
    console.log(`--- Score ${brief.score} | ${brief.date} ---`);
    console.log(`File: ${brief.file}`);
    console.log(`URL: ${brief.url}`);
    if (brief.scoring_breakdown) {
      console.log(`Breakdown: ${brief.scoring_breakdown}`);
    }
    console.log('');
    console.log(brief.body.split('\n').slice(0, 20).join('\n'));
    console.log('');
  }

  console.log(`Total: ${briefs.length} unreacted`);
  console.log(`Top score: ${sorted[0]?.score || 0}`);
}

const briefs = scanUnreacted();
printSummary(briefs);
