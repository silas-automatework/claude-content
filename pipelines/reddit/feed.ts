/**
 * Reddit Feed Collector
 *
 * Fetches top posts from a curated list of subreddits via Reddit's public
 * .json endpoint. No API key, no OAuth. Just HTTP and a list of subs.
 *
 * Setup:
 *   - Edit pipelines/reddit/config.json to choose subreddits
 *   - Optionally set INBOX_DIR to choose where output lands (default: ./inbox)
 *
 * Usage: tsx pipelines/reddit/feed.ts
 */

import * as fs from 'fs';
import * as path from 'path';

// === Configuration ===

const INBOX_DIR = process.env['INBOX_DIR'] || path.join(process.cwd(), 'inbox');
const REDDIT_DIR = path.join(INBOX_DIR, 'reddit');
const CSV_PATH = path.join(REDDIT_DIR, 'feed.csv');
const CONFIG_PATH = path.join(process.cwd(), 'pipelines', 'reddit', 'config.json');

const CSV_HEADER = 'url,subreddit,author,score,comments,title,selftext_preview,added,scored,rating';

// === Types ===

interface SubredditConfig {
  name: string;
  sort: string;
  time: string;
  limit: number;
}

interface FeedConfig {
  subreddits: SubredditConfig[];
  user_agent: string;
  request_delay_ms: number;
  min_score: number;
  min_comments: number;
}

interface RedditPost {
  url: string;
  subreddit: string;
  author: string;
  score: number;
  comments: number;
  title: string;
  selftext_preview: string;
  added: string;
  scored: string;
  rating: string;
}

interface RedditListingChild {
  kind: string;
  data: {
    permalink: string;
    subreddit: string;
    author: string;
    score: number;
    num_comments: number;
    title: string;
    selftext: string;
    stickied: boolean;
    over_18: boolean;
    is_self: boolean;
  };
}

interface RedditListing {
  data: { children: RedditListingChild[] };
}

// === Helpers ===

function getToday(): string {
  return new Date().toISOString().split('T')[0] ?? '';
}

function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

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

function loadExistingUrls(): Set<string> {
  const urls = new Set<string>();
  if (!fs.existsSync(CSV_PATH)) return urls;

  const content = fs.readFileSync(CSV_PATH, 'utf-8');
  const lines = content.trim().split('\n');
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]?.trim();
    if (!line) continue;
    const fields = parseCsvLine(line);
    if (fields[0]) urls.add(fields[0]);
  }
  return urls;
}

function ensureCSVExists(): void {
  if (!fs.existsSync(REDDIT_DIR)) {
    fs.mkdirSync(REDDIT_DIR, { recursive: true });
  }
  if (!fs.existsSync(CSV_PATH)) {
    fs.writeFileSync(CSV_PATH, CSV_HEADER + '\n', 'utf-8');
    console.log(`Created CSV: ${CSV_PATH}`);
  }
}

function appendToCSV(posts: RedditPost[]): void {
  const lines = posts.map(p =>
    [
      p.url, p.subreddit, p.author,
      String(p.score), String(p.comments),
      p.title, p.selftext_preview,
      p.added, p.scored, p.rating,
    ].map(escapeCSV).join(',')
  );
  fs.appendFileSync(CSV_PATH, lines.join('\n') + '\n', 'utf-8');
}

function loadConfig(): FeedConfig {
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(
      `Config not found: ${CONFIG_PATH}\n` +
      `Copy pipelines/reddit/config.example.json to config.json and customize it.`
    );
  }
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
}

function filterPost(child: RedditListingChild, opts: { min_score: number; min_comments: number }): boolean {
  const d = child.data;
  if (d.stickied) return false;
  if (d.over_18) return false;
  if (d.score < opts.min_score) return false;
  if (d.num_comments < opts.min_comments) return false;
  return true;
}

function parseRedditListing(data: RedditListing, opts: { min_score: number; min_comments: number }): RedditPost[] {
  const today = getToday();
  const posts: RedditPost[] = [];
  if (!data?.data?.children) return posts;

  for (const child of data.data.children) {
    if (child.kind !== 't3') continue;
    if (!filterPost(child, opts)) continue;

    const d = child.data;
    const selftext = d.selftext || '';
    const preview = selftext.slice(0, 200).replace(/\n/g, ' ').trim();

    posts.push({
      url: `https://www.reddit.com${d.permalink}`,
      subreddit: d.subreddit,
      author: d.author,
      score: d.score,
      comments: d.num_comments,
      title: d.title,
      selftext_preview: d.is_self ? preview : '',
      added: today,
      scored: 'false',
      rating: '',
    });
  }

  return posts;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchSubreddit(
  sub: SubredditConfig,
  userAgent: string,
  filterOpts: { min_score: number; min_comments: number },
): Promise<RedditPost[]> {
  const url = `https://old.reddit.com/r/${sub.name}/${sub.sort}.json?t=${sub.time}&limit=${sub.limit}&raw_json=1`;

  const response = await fetch(url, {
    headers: { 'User-Agent': userAgent, 'Accept': 'application/json' },
  });

  if (response.status === 429) {
    const retryAfter = parseInt(response.headers.get('Retry-After') || '60', 10);
    console.warn(`  Rate limited. Waiting ${retryAfter}s...`);
    await sleep(retryAfter * 1000);
    const retry = await fetch(url, {
      headers: { 'User-Agent': userAgent, 'Accept': 'application/json' },
    });
    if (!retry.ok) {
      console.error(`  Failed after retry: ${retry.status}`);
      return [];
    }
    return parseRedditListing(await retry.json() as RedditListing, filterOpts);
  }

  if (!response.ok) {
    console.error(`  Failed to fetch r/${sub.name}: ${response.status}`);
    return [];
  }

  return parseRedditListing(await response.json() as RedditListing, filterOpts);
}

// === Main ===

async function main(): Promise<void> {
  console.log('=== Reddit Feed Collector ===\n');

  const config = loadConfig();
  console.log(`Loaded config: ${config.subreddits.length} subreddits`);

  ensureCSVExists();
  const existingUrls = loadExistingUrls();
  console.log(`Loaded ${existingUrls.size} existing URLs from CSV`);

  const filterOpts = { min_score: config.min_score, min_comments: config.min_comments };
  let totalNew = 0;
  let totalDupes = 0;

  for (const sub of config.subreddits) {
    process.stdout.write(`Fetching r/${sub.name} (${sub.sort}/${sub.time}, limit ${sub.limit})... `);

    try {
      const posts = await fetchSubreddit(sub, config.user_agent, filterOpts);
      let newCount = 0;
      let dupeCount = 0;
      const newPosts: RedditPost[] = [];

      for (const post of posts) {
        if (existingUrls.has(post.url)) {
          dupeCount++;
          continue;
        }
        existingUrls.add(post.url);
        newPosts.push(post);
        newCount++;
      }

      if (newPosts.length > 0) appendToCSV(newPosts);

      console.log(`${posts.length} posts, ${newCount} new, ${dupeCount} dupes`);
      totalNew += newCount;
      totalDupes += dupeCount;
    } catch (err: any) {
      console.log(`ERROR: ${err.message}`);
    }

    await sleep(config.request_delay_ms);
  }

  console.log(`\n=== Summary ===`);
  console.log(`New posts added: ${totalNew}`);
  console.log(`Duplicates skipped: ${totalDupes}`);
  console.log(`CSV: ${CSV_PATH}`);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
