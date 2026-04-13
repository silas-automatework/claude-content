/**
 * RSS Feed Collector
 *
 * Fetches articles from RSS/Atom feeds, deduplicates against a local CSV,
 * and appends new items. Classic feed parser, nothing fancy.
 *
 * Setup:
 *   - Edit pipelines/rss/config.json to add your feeds
 *   - Optionally set INBOX_DIR to choose where output lands (default: ./inbox)
 *
 * Usage: tsx pipelines/rss/feed.ts
 *        tsx pipelines/rss/feed.ts --max-age 72   (override max age in hours)
 */

import * as fs from 'fs';
import * as path from 'path';
import { XMLParser } from 'fast-xml-parser';

// === Configuration ===

const INBOX_DIR = process.env['INBOX_DIR'] || path.join(process.cwd(), 'inbox');
const RSS_DIR = path.join(INBOX_DIR, 'rss');
const CSV_PATH = path.join(RSS_DIR, 'feed.csv');
const CONFIG_PATH = path.join(process.cwd(), 'pipelines', 'rss', 'config.json');

const CSV_HEADER = 'url,title,source,author,published,summary,category,language,added,scored,score';

// === Types ===

interface FeedConfig {
  url: string;
  name: string;
  category: string;
  language: string;
}

interface Config {
  feeds: FeedConfig[];
  request_delay_ms: number;
  max_age_hours: number;
  max_items_per_feed: number;
}

interface Article {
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

interface ParsedArticle {
  url: string;
  title: string;
  author: string;
  published: string;
  summary: string;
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

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
}

function isWithinMaxAge(dateStr: string, maxAgeHours: number): boolean {
  const date = parseDate(dateStr);
  if (!date) return true;
  const ageMs = Date.now() - date.getTime();
  return ageMs <= maxAgeHours * 60 * 60 * 1000;
}

function formatDate(dateStr: string): string {
  const date = parseDate(dateStr);
  if (!date) return '';
  return date.toISOString().split('T')[0] ?? '';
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
  if (!fs.existsSync(RSS_DIR)) {
    fs.mkdirSync(RSS_DIR, { recursive: true });
  }
  if (!fs.existsSync(CSV_PATH)) {
    fs.writeFileSync(CSV_PATH, CSV_HEADER + '\n', 'utf-8');
    console.log(`Created CSV: ${CSV_PATH}`);
  }
}

function appendToCSV(articles: Article[]): void {
  const lines = articles.map(a =>
    [
      a.url, a.title, a.source, a.author, a.published,
      a.summary, a.category, a.language, a.added, a.scored, a.score,
    ].map(escapeCSV).join(',')
  );
  fs.appendFileSync(CSV_PATH, lines.join('\n') + '\n', 'utf-8');
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  isArray: (name) => ['item', 'entry'].includes(name),
  processEntities: false,
});

function parseRssFeed(xml: string): ParsedArticle[] {
  const parsed = xmlParser.parse(xml);
  const articles: ParsedArticle[] = [];

  // RSS 2.0
  const channel = parsed?.rss?.channel;
  if (channel?.item) {
    for (const item of channel.item) {
      const url = item.link?.['#text'] || item.link || '';
      const title = item.title?.['#text'] || item.title || '';
      const author = item['dc:creator']?.['#text'] || item['dc:creator'] || item.author || '';
      const published = item.pubDate || item.published || '';
      const description = item.description?.['#text'] || item.description || '';
      const summary = stripHtml(String(description)).slice(0, 300);

      if (url && title) {
        articles.push({
          url: String(url).trim(),
          title: stripHtml(String(title)),
          author: String(author),
          published: String(published),
          summary,
        });
      }
    }
    return articles;
  }

  // Atom
  const feed = parsed?.feed;
  if (feed?.entry) {
    for (const entry of feed.entry) {
      let url = '';
      if (Array.isArray(entry.link)) {
        const alt = entry.link.find((l: any) => l['@_rel'] === 'alternate') || entry.link[0];
        url = alt?.['@_href'] || '';
      } else if (typeof entry.link === 'object') {
        url = entry.link['@_href'] || '';
      } else {
        url = entry.link || '';
      }

      const title = entry.title?.['#text'] || entry.title || '';
      const authorObj = entry.author;
      const author = authorObj?.name?.['#text'] || authorObj?.name || (typeof authorObj === 'string' ? authorObj : '');
      const published = entry.published || entry.updated || '';
      const content = entry.summary?.['#text'] || entry.summary || entry.content?.['#text'] || entry.content || '';
      const summary = stripHtml(String(content)).slice(0, 300);

      if (url && title) {
        articles.push({
          url: String(url).trim(),
          title: stripHtml(String(title)),
          author: String(author),
          published: String(published),
          summary,
        });
      }
    }
    return articles;
  }

  return articles;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchFeed(feed: FeedConfig, maxAgeHours: number, maxItems: number): Promise<ParsedArticle[]> {
  const response = await fetch(feed.url, {
    headers: {
      'User-Agent': 'content-pipelines-rss/1.0',
      'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml',
    },
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  const xml = await response.text();
  let articles = parseRssFeed(xml);
  articles = articles.filter(a => isWithinMaxAge(a.published, maxAgeHours));
  return articles.slice(0, maxItems);
}

// === Main ===

async function main(): Promise<void> {
  console.log('=== RSS Feed Collector ===\n');

  if (!fs.existsSync(CONFIG_PATH)) {
    console.error(
      `Config not found: ${CONFIG_PATH}\n` +
      `Copy pipelines/rss/config.example.json to config.json and customize it.`
    );
    process.exit(1);
  }
  const config: Config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));

  const maxAgeArg = process.argv.find(a => a.startsWith('--max-age'));
  const maxAgeHours = maxAgeArg
    ? parseInt(maxAgeArg.split('=')[1] || process.argv[process.argv.indexOf('--max-age') + 1] || String(config.max_age_hours), 10)
    : config.max_age_hours;

  console.log(`Feeds: ${config.feeds.length}`);
  console.log(`Max age: ${maxAgeHours}h`);
  console.log(`Max items per feed: ${config.max_items_per_feed}\n`);

  ensureCSVExists();
  const existingUrls = loadExistingUrls();
  console.log(`Existing URLs in CSV: ${existingUrls.size}\n`);

  const today = getToday();
  let totalNew = 0;
  let totalDupes = 0;
  let totalErrors = 0;

  for (const feed of config.feeds) {
    process.stdout.write(`${feed.name} (${feed.category})... `);

    try {
      const articles = await fetchFeed(feed, maxAgeHours, config.max_items_per_feed);
      let newCount = 0;
      let dupeCount = 0;
      const newArticles: Article[] = [];

      for (const article of articles) {
        if (existingUrls.has(article.url)) {
          dupeCount++;
          continue;
        }
        existingUrls.add(article.url);
        newArticles.push({
          url: article.url,
          title: article.title,
          source: feed.name,
          author: article.author,
          published: formatDate(article.published),
          summary: article.summary,
          category: feed.category,
          language: feed.language,
          added: today,
          scored: 'false',
          score: '',
        });
        newCount++;
      }

      if (newArticles.length > 0) appendToCSV(newArticles);

      console.log(`${articles.length} articles, ${newCount} new, ${dupeCount} dupes`);
      totalNew += newCount;
      totalDupes += dupeCount;
    } catch (err: any) {
      console.log(`ERROR: ${err.message}`);
      totalErrors++;
    }

    await sleep(config.request_delay_ms);
  }

  console.log('\n=== Summary ===');
  console.log(`New articles added: ${totalNew}`);
  console.log(`Duplicates skipped: ${totalDupes}`);
  if (totalErrors > 0) console.log(`Feeds with errors: ${totalErrors}`);
  console.log(`CSV: ${CSV_PATH}`);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
