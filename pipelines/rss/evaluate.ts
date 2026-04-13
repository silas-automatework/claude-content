/**
 * RSS Evaluator
 *
 * Reads unscored articles from feed.csv, evaluates them via Claude Code headless
 * (`claude -p`) using the embedded news-scorer SKILL.md, writes a markdown brief
 * for every high-scoring article, and updates the CSV.
 *
 * No API tokens consumed. Runs through your local Claude Code subscription.
 *
 * Usage: tsx pipelines/rss/evaluate.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

// === Configuration ===

const INBOX_DIR = process.env['INBOX_DIR'] || path.join(process.cwd(), 'inbox');
const RSS_DIR = path.join(INBOX_DIR, 'rss');
const CSV_PATH = path.join(RSS_DIR, 'feed.csv');
const SKILL_PATH = path.join(process.cwd(), '.claude', 'skills', 'news-scorer', 'SKILL.md');
const POSITIONING_PATH = path.join(process.cwd(), 'positioning.md');
const SCORE_THRESHOLD = parseInt(process.env['SCORE_THRESHOLD_RSS'] || '8', 10);
const BATCH_SIZE = 8;

// === Types ===

interface CsvRow {
  url: string;
  title: string;
  source: string;
  author: string;
  published: string;
  summary: string;
  category: string;
  language: string;
  added: string;
  scored: string;
  score: string;
}

interface NewsScore {
  url: string;
  score: number;
  breakdown: string;
  context: string;
  practitioner_take: string;
  post_hook: string;
  key_takeaway: string;
}

// === CSV ===

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        fields.push(current);
        current = '';
      } else {
        current += char;
      }
    }
  }
  fields.push(current);
  return fields;
}

function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function readCsv(): CsvRow[] {
  if (!fs.existsSync(CSV_PATH)) {
    console.error(`CSV not found: ${CSV_PATH}`);
    console.error(`Run "npm run rss-feed" first to collect articles.`);
    process.exit(1);
  }

  const content = fs.readFileSync(CSV_PATH, 'utf-8');
  const lines = content.trim().split('\n');
  if (lines.length <= 1) return [];

  const rows: CsvRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]?.trim();
    if (!line) continue;
    const fields = parseCsvLine(line);
    rows.push({
      url: fields[0] || '',
      title: fields[1] || '',
      source: fields[2] || '',
      author: fields[3] || '',
      published: fields[4] || '',
      summary: fields[5] || '',
      category: fields[6] || '',
      language: fields[7] || '',
      added: fields[8] || '',
      scored: fields[9] || 'false',
      score: fields[10] || '',
    });
  }
  return rows;
}

function writeCsv(rows: CsvRow[]): void {
  const header = 'url,title,source,author,published,summary,category,language,added,scored,score';
  const lines = rows.map(row =>
    [
      row.url, row.title, row.source, row.author, row.published,
      row.summary, row.category, row.language, row.added, row.scored, row.score,
    ].map(escapeCSV).join(',')
  );
  fs.writeFileSync(CSV_PATH, [header, ...lines].join('\n') + '\n', 'utf-8');
}

// === Prompt building ===

function checkPositioning(): void {
  if (!fs.existsSync(POSITIONING_PATH)) {
    console.error(`positioning.md not found.`);
    console.error(`Copy positioning.example.md to positioning.md and fill it in,`);
    console.error(`or run the onboard skill: claude -p "use the onboard skill"`);
    process.exit(1);
  }
}

function buildScoringPrompt(rows: CsvRow[]): string {
  const skillContent = fs.readFileSync(SKILL_PATH, 'utf-8');
  const positioning = fs.readFileSync(POSITIONING_PATH, 'utf-8');

  const articleBlock = rows.map((r, i) =>
    `### Article ${i + 1}
URL: ${r.url}
Source: ${r.source} (${r.category}, ${r.language})
Title: ${r.title}
Published: ${r.published}

${r.summary}`
  ).join('\n\n---\n\n');

  return `You are the news-scorer. Here is your skill context:

${skillContent}

---

Here is the user's positioning. Use this as the basis for all scoring decisions:

${positioning}

---

Score the following ${rows.length} articles according to the criteria above.

${articleBlock}

---

IMPORTANT: Respond with a JSON array ONLY. No markdown, no prose, no code fences. Just valid JSON.

Format: array of objects with fields: url, score (integer 0-12), breakdown (string), context (string), practitioner_take (string), post_hook (string), key_takeaway (string).

Example:
[
  {
    "url": "https://...",
    "score": 9,
    "breakdown": "Audience=2, NonExpert=2, Practitioner=2, Novelty=1, Take=1, Timing=1",
    "context": "What's the news in 1-2 sentences",
    "practitioner_take": "What angle the user could bring",
    "post_hook": "One-sentence opener for a LinkedIn post",
    "key_takeaway": "The one thing the audience should walk away with"
  }
]`;
}

function evaluateWithClaude(rows: CsvRow[]): NewsScore[] {
  const prompt = buildScoringPrompt(rows);

  const tmpFile = path.join(RSS_DIR, '.evaluate-prompt.tmp');
  fs.writeFileSync(tmpFile, prompt, 'utf-8');

  try {
    const result = execSync(
      `cat "${tmpFile}" | claude -p --output-format json`,
      {
        encoding: 'utf-8',
        timeout: 180_000,
        maxBuffer: 10 * 1024 * 1024,
        stdio: ['pipe', 'pipe', 'pipe'],
      }
    );

    let parsed: any;
    try {
      parsed = JSON.parse(result);
    } catch {
      const match = result.match(/\[[\s\S]*\]/);
      if (match) {
        parsed = JSON.parse(match[0]);
      } else {
        console.error('Could not parse Claude response as JSON');
        console.error('Raw output:', result.slice(0, 500));
        return [];
      }
    }

    const scores: NewsScore[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.result)
        ? parsed.result
        : (() => {
            if (typeof parsed.result === 'string') {
              const match = parsed.result.match(/\[[\s\S]*\]/);
              if (match) return JSON.parse(match[0]);
            }
            return [];
          })();

    return scores;
  } catch (err: any) {
    console.error('Claude evaluation failed:', err.message);
    if (err.stderr) console.error(err.stderr.toString().slice(0, 500));
    return [];
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
}

// === Markdown output ===

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);
}

function createMarkdownFile(row: CsvRow, score: NewsScore): void {
  const date = new Date().toISOString().split('T')[0];
  const sourceSlug = slugify(row.source);
  const titleSlug = slugify(row.title);
  const filename = `${date}-${sourceSlug}-${titleSlug}.md`;
  const filepath = path.join(RSS_DIR, filename);

  if (fs.existsSync(filepath)) {
    console.log(`  Skipping (exists): ${filename}`);
    return;
  }

  const content = `---
date: ${date}
source: rss
feed: "${row.source}"
category: ${row.category}
language: ${row.language}
url: ${row.url}
title: "${row.title.replace(/"/g, '\\"')}"
author: "${row.author.replace(/"/g, '\\"')}"
published: ${row.published}
status: raw
score: ${score.score}
scoring_breakdown: "${score.breakdown}"
reaction_written: false
---

## Original Article

**${row.title}**

${row.summary}

[Read more](${row.url})

## Context

${score.context}

## Practitioner Take

${score.practitioner_take}

## Post Hook

${score.post_hook}

## Key Takeaway

${score.key_takeaway}
`;

  fs.writeFileSync(filepath, content, 'utf-8');
  console.log(`  Created: ${filename} (score: ${score.score})`);
}

// === Main ===

async function main(): Promise<void> {
  console.log('=== RSS Evaluator ===\n');

  checkPositioning();

  console.log('Phase 1: Reading CSV...');
  const allRows = readCsv();
  const unscoredRows = allRows.filter(r => r.scored === 'false');

  console.log(`  Total rows: ${allRows.length}`);
  console.log(`  Unscored: ${unscoredRows.length}`);

  if (unscoredRows.length === 0) {
    console.log('\nNo unscored articles. Done.');
    return;
  }

  console.log('\nPhase 2: Evaluating with Claude Code (headless, in batches)...');
  const allScores: NewsScore[] = [];

  for (let i = 0; i < unscoredRows.length; i += BATCH_SIZE) {
    const batch = unscoredRows.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(unscoredRows.length / BATCH_SIZE);

    console.log(`  Batch ${batchNum}/${totalBatches} (${batch.length} articles)...`);
    const scores = evaluateWithClaude(batch);
    allScores.push(...scores);
    console.log(`  Got ${scores.length} scores`);
  }

  const scoreMap = new Map<string, NewsScore>();
  for (const score of allScores) {
    scoreMap.set(score.url, score);
  }

  console.log('\nPhase 3: Creating markdown briefs...');
  let created = 0;

  for (const row of unscoredRows) {
    const score = scoreMap.get(row.url);
    if (!score) continue;

    if (score.score >= SCORE_THRESHOLD) {
      createMarkdownFile(row, score);
      created++;
    }
  }

  console.log(`  Created ${created} markdown briefs (threshold: ${SCORE_THRESHOLD}+)`);

  console.log('\nPhase 4: Updating CSV...');
  for (const row of allRows) {
    const score = scoreMap.get(row.url);
    if (score) {
      row.scored = 'true';
      row.score = String(score.score);
    }
  }
  writeCsv(allRows);
  console.log('  CSV updated');

  console.log('\n=== Summary ===');
  console.log(`Evaluated: ${allScores.length} articles`);
  console.log(`High score (>=${SCORE_THRESHOLD}): ${allScores.filter(s => s.score >= SCORE_THRESHOLD).length}`);
  console.log(`Markdown briefs created: ${created}`);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
