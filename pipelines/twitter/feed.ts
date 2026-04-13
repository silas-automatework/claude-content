/**
 * Twitter Feed Collector
 *
 * Uses the xAI Responses API with the x_search tool. Grok is the only model
 * with native access to live X/Twitter, so this pipeline asks Grok to find
 * posts matching a custom prompt and writes them to a local CSV.
 *
 * Setup:
 *   - Set XAI_API_KEY in your environment (.env)
 *   - Edit pipelines/twitter/prompt.txt to describe what you're looking for
 *   - Optionally set INBOX_DIR to choose where output lands (default: ./inbox)
 *
 * Usage: tsx pipelines/twitter/feed.ts
 */

import { config as loadEnv } from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

loadEnv();

// === Configuration ===

const XAI_API_KEY = process.env['XAI_API_KEY'];
const API_URL = 'https://api.x.ai/v1/responses';
const MODEL = process.env['XAI_MODEL'] || 'grok-4-1-fast';

const INBOX_DIR = process.env['INBOX_DIR'] || path.join(process.cwd(), 'inbox');
const TWITTER_DIR = path.join(INBOX_DIR, 'twitter');
const CSV_PATH = path.join(TWITTER_DIR, 'feed.csv');

const PROMPT_PATH = path.join(process.cwd(), 'pipelines', 'twitter', 'prompt.txt');

const CSV_HEADER = 'url,author,engagement,summary,added,scored,score';

// === Types ===

interface Post {
  url: string;
  author: string;
  engagement: string;
  summary: string;
  added: string;
  scored: string;
  score: string;
}

interface XAIResponse {
  output: Array<{
    type: string;
    role?: string;
    content?: Array<{
      type: string;
      text?: string;
      annotations?: Array<{
        type: string;
        url?: string;
      }>;
    }>;
  }>;
}

interface GrokPost {
  url: string;
  author: string;
  engagement: string;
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

function loadExistingUrls(): Set<string> {
  const urls = new Set<string>();
  if (!fs.existsSync(CSV_PATH)) return urls;

  const content = fs.readFileSync(CSV_PATH, 'utf-8');
  const lines = content.trim().split('\n');
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const url = line.split(',')[0];
    if (url) urls.add(url);
  }
  return urls;
}

function ensureCSVExists(): void {
  if (!fs.existsSync(TWITTER_DIR)) {
    fs.mkdirSync(TWITTER_DIR, { recursive: true });
  }
  if (!fs.existsSync(CSV_PATH)) {
    fs.writeFileSync(CSV_PATH, CSV_HEADER + '\n', 'utf-8');
    console.log(`Created CSV: ${CSV_PATH}`);
  }
}

function appendToCSV(posts: Post[]): void {
  const lines = posts.map(p =>
    [p.url, p.author, p.engagement, p.summary, p.added, p.scored, p.score]
      .map(escapeCSV)
      .join(',')
  );
  fs.appendFileSync(CSV_PATH, lines.join('\n') + '\n', 'utf-8');
}

function loadPrompt(): string {
  if (!fs.existsSync(PROMPT_PATH)) {
    throw new Error(
      `Prompt file not found: ${PROMPT_PATH}\n` +
      `Copy pipelines/twitter/prompt.example.txt to prompt.txt and customize it.`
    );
  }
  return fs.readFileSync(PROMPT_PATH, 'utf-8').trim();
}

function parseGrokResponse(response: string): GrokPost[] {
  const posts: GrokPost[] = [];
  const blocks = response.split('---').filter(b => b.trim());

  for (const block of blocks) {
    const urlMatch = block.match(/URL:\s*(https:\/\/(?:x|twitter)\.com\/\S+)/i);
    const authorMatch = block.match(/Author:\s*(@?\S+)/i);
    const engagementMatch = block.match(/Engagement:\s*(.+)/i);
    const summaryMatch = block.match(/Summary:\s*(.+)/is);

    if (urlMatch) {
      posts.push({
        url: urlMatch[1]?.trim() ?? '',
        author: authorMatch?.[1]?.trim() ?? 'unknown',
        engagement: engagementMatch?.[1]?.trim() ?? 'unknown',
        summary: summaryMatch?.[1]?.trim().replace(/\n/g, ' ') ?? '',
      });
    }
  }

  // Fallback: extract URLs from raw text if structured parsing fails
  if (posts.length === 0) {
    const urlMatches = response.matchAll(/https:\/\/(?:x|twitter)\.com\/(\w+)\/status\/(\d+)/g);
    for (const match of urlMatches) {
      posts.push({
        url: match[0],
        author: `@${match[1]}`,
        engagement: 'unknown',
        summary: '',
      });
    }
  }

  return posts;
}

function extractTextFromResponse(data: XAIResponse): { text: string; urls: string[] } {
  let text = '';
  const urls: string[] = [];

  for (const output of data.output) {
    if (output.type === 'message' && output.content) {
      for (const content of output.content) {
        if (content.type === 'output_text' && content.text) {
          text = content.text;
          if (content.annotations) {
            for (const annotation of content.annotations) {
              if (annotation.type === 'url_citation' && annotation.url) {
                urls.push(annotation.url);
              }
            }
          }
        }
      }
    }
  }

  return { text, urls };
}

async function callXAIAPI(): Promise<GrokPost[]> {
  if (!XAI_API_KEY) {
    throw new Error('XAI_API_KEY not set in .env');
  }

  const prompt = loadPrompt();
  console.log(`Calling xAI API with model: ${MODEL}`);

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${XAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      input: [{ role: 'user', content: prompt }],
      tools: [{ type: 'x_search' }],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API error ${response.status}: ${errorText}`);
  }

  const data = await response.json() as XAIResponse;
  const { text, urls } = extractTextFromResponse(data);

  if (!text && urls.length === 0) {
    throw new Error('No content in API response');
  }

  let posts = parseGrokResponse(text);

  if (posts.length === 0 && urls.length > 0) {
    console.log('Structured parsing failed, using URL annotations as fallback');
    posts = urls.map(url => {
      const match = url.match(/x\.com\/(\w+)\/status\/(\d+)/);
      return {
        url,
        author: match && match[1] !== 'i' ? `@${match[1]}` : 'unknown',
        engagement: 'unknown',
        summary: '',
      };
    });
  }

  return posts;
}

// === Main ===

async function main(): Promise<void> {
  console.log('=== Twitter Feed Collector (xAI / Grok) ===\n');

  ensureCSVExists();
  const existingUrls = loadExistingUrls();
  console.log(`Loaded ${existingUrls.size} existing URLs from CSV`);

  const today = getToday();

  let grokPosts: GrokPost[];
  try {
    grokPosts = await callXAIAPI();
    console.log(`Grok returned ${grokPosts.length} posts`);
  } catch (error) {
    console.error('Failed to call xAI API:', error);
    process.exit(1);
  }

  const newPosts: Post[] = [];
  let duplicateCount = 0;

  for (const grokPost of grokPosts) {
    if (existingUrls.has(grokPost.url)) {
      duplicateCount++;
      continue;
    }

    newPosts.push({
      url: grokPost.url,
      author: grokPost.author,
      engagement: grokPost.engagement,
      summary: grokPost.summary,
      added: today,
      scored: 'false',
      score: '',
    });

    existingUrls.add(grokPost.url);
  }

  if (newPosts.length > 0) {
    appendToCSV(newPosts);
    console.log(`\nAdded ${newPosts.length} new posts`);
  } else {
    console.log('\nNo new posts to add');
  }

  if (duplicateCount > 0) {
    console.log(`Skipped ${duplicateCount} duplicates`);
  }

  console.log(`\nCSV: ${CSV_PATH}`);
}

main().catch(console.error);
