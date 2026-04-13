/**
 * Reddit Evaluator
 *
 * Reads unscored posts from feed.csv, fetches full text + top comments via
 * the public Reddit .json endpoint, evaluates them via Claude Code headless
 * (`claude -p`) using the embedded reddit-scorer SKILL.md, writes a markdown
 * brief for every high-scoring post, and updates the CSV.
 *
 * No API tokens consumed. Runs through your local Claude Code subscription.
 *
 * Usage: tsx pipelines/reddit/evaluate.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

// === Configuration ===

const INBOX_DIR = process.env['INBOX_DIR'] || path.join(process.cwd(), 'inbox');
const REDDIT_DIR = path.join(INBOX_DIR, 'reddit');
const CSV_PATH = path.join(REDDIT_DIR, 'feed.csv');
const CONFIG_PATH = path.join(process.cwd(), 'pipelines', 'reddit', 'config.json');
const SKILL_PATH = path.join(process.cwd(), '.claude', 'skills', 'reddit-scorer', 'SKILL.md');
const POSITIONING_PATH = path.join(process.cwd(), 'positioning.md');
const SCORE_THRESHOLD = parseInt(process.env['SCORE_THRESHOLD_REDDIT'] || '7', 10);
const BATCH_SIZE = 10;

// === Types ===

interface CsvRow {
  url: string;
  subreddit: string;
  author: string;
  score: string;
  comments: string;
  title: string;
  selftext_preview: string;
  added: string;
  scored: string;
  rating: string;
}

interface FetchedPost {
  url: string;
  subreddit: string;
  author: string;
  title: string;
  selftext: string;
  top_comments: string[];
}

interface PostScore {
  url: string;
  score: number;
  breakdown: string;
  context: string;
  content_idea: string;
  reaction_angles: string[];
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
    console.error(`Run "npm run reddit-feed" first to collect posts.`);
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
      subreddit: fields[1] || '',
      author: fields[2] || '',
      score: fields[3] || '0',
      comments: fields[4] || '0',
      title: fields[5] || '',
      selftext_preview: fields[6] || '',
      added: fields[7] || '',
      scored: fields[8] || 'false',
      rating: fields[9] || '',
    });
  }
  return rows;
}

function writeCsv(rows: CsvRow[]): void {
  const header = 'url,subreddit,author,score,comments,title,selftext_preview,added,scored,rating';
  const lines = rows.map(row =>
    [
      row.url, row.subreddit, row.author, row.score, row.comments,
      row.title, row.selftext_preview, row.added, row.scored, row.rating,
    ].map(escapeCSV).join(',')
  );
  fs.writeFileSync(CSV_PATH, [header, ...lines].join('\n') + '\n', 'utf-8');
}

// === Reddit fetch ===

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function loadUserAgent(): string {
  try {
    const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    return config.user_agent || 'content-pipelines/1.0';
  } catch {
    return 'content-pipelines/1.0';
  }
}

function parseRedditComments(data: any[]): string[] {
  const comments: string[] = [];
  if (!Array.isArray(data) || data.length < 2) return comments;

  const commentListing = data[1];
  if (!commentListing?.data?.children) return comments;

  for (const child of commentListing.data.children) {
    if (child.kind !== 't1') continue;
    const body = child.data?.body;
    if (!body) continue;
    const trimmed = body.slice(0, 300).replace(/\n/g, ' ').trim();
    comments.push(trimmed);
    if (comments.length >= 5) break;
  }
  return comments;
}

async function fetchPostFullText(
  url: string,
  userAgent: string,
): Promise<{ selftext: string; top_comments: string[] } | null> {
  try {
    const jsonUrl = url.endsWith('/') ? `${url}.json` : `${url}.json`;
    const response = await fetch(jsonUrl, {
      headers: { 'User-Agent': userAgent },
    });

    if (!response.ok) {
      console.warn(`  Failed to fetch post: ${response.status}`);
      return null;
    }

    const data = await response.json() as any[];
    if (!Array.isArray(data) || data.length < 1) return null;

    const postData = data[0]?.data?.children?.[0]?.data;
    const selftext = postData?.selftext || '';
    const top_comments = parseRedditComments(data);

    return { selftext, top_comments };
  } catch (err: any) {
    console.warn(`  Error fetching post: ${err.message}`);
    return null;
  }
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

function buildScoringPrompt(posts: FetchedPost[]): string {
  const skillContent = fs.readFileSync(SKILL_PATH, 'utf-8');
  const positioning = fs.readFileSync(POSITIONING_PATH, 'utf-8');

  const postBlock = posts.map((p, i) => {
    let block = `### Post ${i + 1}\nURL: ${p.url}\nSubreddit: r/${p.subreddit}\nAuthor: u/${p.author}\nTitle: ${p.title}\n\n${p.selftext}`;
    if (p.top_comments.length > 0) {
      block += '\n\nTop comments:\n' + p.top_comments.map(c => `- ${c}`).join('\n');
    }
    return block;
  }).join('\n\n---\n\n');

  return `You are the reddit-scorer. Here is your skill context:

${skillContent}

---

Here is the user's positioning. Use this as the basis for all scoring decisions:

${positioning}

---

Score the following ${posts.length} Reddit posts according to the criteria above.

${postBlock}

---

IMPORTANT: Respond with a JSON array ONLY. No markdown, no prose, no code fences. Just valid JSON.

Format: array of objects with fields: url, score (integer 0-11), breakdown (string), context (string), content_idea (string), reaction_angles (array of strings).

Example:
[
  {
    "url": "https://www.reddit.com/...",
    "score": 8,
    "breakdown": "Relevance=2, Angle=2, Identification=2, Shareability=1, Content=1, Framework=0",
    "context": "Why this performs as content...",
    "content_idea": "Concrete pitch for an original post...",
    "reaction_angles": ["Angle 1: ...", "Angle 2: ..."]
  }
]`;
}

function evaluateWithClaude(posts: FetchedPost[]): PostScore[] {
  const prompt = buildScoringPrompt(posts);

  const tmpFile = path.join(REDDIT_DIR, '.evaluate-prompt.tmp');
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

    const scores: PostScore[] = Array.isArray(parsed)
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

function createMarkdownFile(
  row: CsvRow,
  score: PostScore,
  selftext: string,
  top_comments: string[],
): void {
  const date = new Date().toISOString().split('T')[0];
  const titleSlug = slugify(row.title.slice(0, 60));
  const filename = `${date}-${row.subreddit.toLowerCase()}-${titleSlug}.md`;
  const filepath = path.join(REDDIT_DIR, filename);

  if (fs.existsSync(filepath)) {
    console.log(`  Skipping (exists): ${filename}`);
    return;
  }

  const anglesText = score.reaction_angles.map(a => `- ${a}`).join('\n');
  const commentsText = top_comments.length > 0
    ? top_comments.map(c => `- ${c}`).join('\n')
    : '(no comments fetched)';

  const content = `---
date: ${date}
source: reddit
subreddit: ${row.subreddit}
author: "u/${row.author}"
url: ${row.url}
upvotes: ${row.score}
comments: ${row.comments}
status: raw
rating: ${score.score}
scoring_breakdown: "${score.breakdown}"
reaction_written: false
---

## Original Post

### ${row.title}

${selftext || row.selftext_preview || '(no text)'}

## Top Comments

${commentsText}

## Context

${score.context}

## Content Idea

${score.content_idea}

## Reaction Angles

${anglesText}
`;

  fs.writeFileSync(filepath, content, 'utf-8');
  console.log(`  Created: ${filename}`);
}

// === Main ===

async function main(): Promise<void> {
  console.log('=== Reddit Evaluator ===\n');

  checkPositioning();

  console.log('Phase 1: Reading CSV...');
  const allRows = readCsv();
  const unscoredRows = allRows.filter(r => r.scored === 'false');

  console.log(`  Total rows: ${allRows.length}`);
  console.log(`  Unscored: ${unscoredRows.length}`);

  if (unscoredRows.length === 0) {
    console.log('\nNo unscored posts. Done.');
    return;
  }

  console.log('\nPhase 2: Fetching full post text via Reddit .json...');
  const userAgent = loadUserAgent();
  const fetchedPosts: FetchedPost[] = [];
  const fetchedMap = new Map<string, { selftext: string; top_comments: string[] }>();

  for (const row of unscoredRows) {
    process.stdout.write(`  Fetching r/${row.subreddit}: ${row.title.slice(0, 50)}... `);
    const result = await fetchPostFullText(row.url, userAgent);

    if (result) {
      fetchedPosts.push({
        url: row.url,
        subreddit: row.subreddit,
        author: row.author,
        title: row.title,
        selftext: result.selftext,
        top_comments: result.top_comments,
      });
      fetchedMap.set(row.url, result);
      console.log('OK');
    } else {
      fetchedPosts.push({
        url: row.url,
        subreddit: row.subreddit,
        author: row.author,
        title: row.title,
        selftext: row.selftext_preview,
        top_comments: [],
      });
      fetchedMap.set(row.url, { selftext: row.selftext_preview, top_comments: [] });
      console.log('(using preview fallback)');
    }

    await sleep(3000);
  }

  console.log(`\n  Fetched: ${fetchedPosts.length}/${unscoredRows.length}`);

  if (fetchedPosts.length === 0) {
    console.log('\nNo posts to evaluate. Done.');
    return;
  }

  console.log('\nPhase 3: Evaluating with Claude Code (headless)...');
  const allScores: PostScore[] = [];

  for (let i = 0; i < fetchedPosts.length; i += BATCH_SIZE) {
    const batch = fetchedPosts.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(fetchedPosts.length / BATCH_SIZE);

    console.log(`  Batch ${batchNum}/${totalBatches} (${batch.length} posts)...`);
    const scores = evaluateWithClaude(batch);
    allScores.push(...scores);
    console.log(`  Got ${scores.length} scores`);
  }

  const scoreMap = new Map<string, PostScore>();
  for (const score of allScores) {
    scoreMap.set(score.url, score);
  }

  console.log('\nPhase 4: Creating markdown briefs...');
  let created = 0;

  for (const row of unscoredRows) {
    const score = scoreMap.get(row.url);
    if (!score) continue;

    if (score.score >= SCORE_THRESHOLD) {
      const fetched = fetchedMap.get(row.url);
      createMarkdownFile(
        row,
        score,
        fetched?.selftext || row.selftext_preview,
        fetched?.top_comments || [],
      );
      created++;
    }
  }

  console.log(`  Created ${created} markdown briefs (threshold: ${SCORE_THRESHOLD}+)`);

  console.log('\nPhase 5: Updating CSV...');
  for (const row of allRows) {
    const score = scoreMap.get(row.url);
    if (score) {
      row.scored = 'true';
      row.rating = String(score.score);
    }
  }
  writeCsv(allRows);
  console.log('  CSV updated');

  console.log('\n=== Summary ===');
  console.log(`Evaluated: ${allScores.length} posts`);
  console.log(`High score (>=${SCORE_THRESHOLD}): ${allScores.filter(s => s.score >= SCORE_THRESHOLD).length}`);
  console.log(`Markdown briefs created: ${created}`);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
