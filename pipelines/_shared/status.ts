/**
 * Pipeline Status — Überblick über den aktuellen Zustand
 *
 * Zeigt: Inbox-Briefs pro Source (raw/used), Content-Drafts (draft/published),
 * und empfiehlt die nächste Aktion.
 *
 * Usage: npm run status
 */

import * as fs from 'fs';
import * as path from 'path';
import matter from 'gray-matter';

const INBOX_DIR = process.env['INBOX_DIR'] || path.join(process.cwd(), 'inbox');
const CONTENT_DIR = process.env['CONTENT_DIR'] || path.join(process.cwd(), 'content');

const sources = ['twitter', 'reddit', 'rss'] as const;

interface SourceStats {
  total: number;
  raw: number;
  used: number;
  highScore: number;
  topScore: number;
}

interface ContentStats {
  total: number;
  draft: number;
  published: number;
}

function scanSource(source: string): SourceStats {
  const dir = path.join(INBOX_DIR, source);
  const stats: SourceStats = { total: 0, raw: 0, used: 0, highScore: 0, topScore: 0 };

  if (!fs.existsSync(dir)) return stats;

  const files = fs.readdirSync(dir).filter(f => f.endsWith('.md'));

  for (const file of files) {
    const content = fs.readFileSync(path.join(dir, file), 'utf-8');
    const { data } = matter(content);

    stats.total++;

    if (data['status'] === 'used' || data['reaction_written'] === true) {
      stats.used++;
    } else {
      stats.raw++;

      const score = typeof data['score'] === 'number'
        ? data['score']
        : typeof data['rating'] === 'number'
          ? data['rating']
          : 0;

      if (score >= 8) stats.highScore++;
      if (score > stats.topScore) stats.topScore = score;
    }
  }

  return stats;
}

function scanContent(): ContentStats {
  const stats: ContentStats = { total: 0, draft: 0, published: 0 };

  if (!fs.existsSync(CONTENT_DIR)) return stats;

  const scanDir = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    const items = fs.readdirSync(dir, { withFileTypes: true });
    for (const item of items) {
      if (!item.isDirectory()) continue;
      if (item.name === 'published') continue;

      const postFile = path.join(dir, item.name, 'post.md');
      if (!fs.existsSync(postFile)) continue;

      const content = fs.readFileSync(postFile, 'utf-8');
      const { data } = matter(content);

      stats.total++;
      if (data['status'] === 'published') {
        stats.published++;
      } else {
        stats.draft++;
      }
    }
  };

  scanDir(CONTENT_DIR);
  scanDir(path.join(CONTENT_DIR, 'published'));

  return stats;
}

function main(): void {
  console.log('=== Pipeline Status ===\n');

  // Inbox
  console.log('Inbox:');
  let totalRaw = 0;
  let totalHighScore = 0;

  for (const source of sources) {
    const stats = scanSource(source);
    if (stats.total === 0) {
      console.log(`  ${source}: (leer)`);
    } else {
      const highLabel = stats.highScore > 0 ? `, ${stats.highScore} mit Score >= 8` : '';
      console.log(`  ${source}: ${stats.raw} offen / ${stats.used} verbraucht (${stats.total} gesamt${highLabel})`);
    }
    totalRaw += stats.raw;
    totalHighScore += stats.highScore;
  }

  console.log('');

  // Content
  const content = scanContent();
  console.log('Content:');
  if (content.total === 0) {
    console.log('  (noch keine Posts)');
  } else {
    console.log(`  ${content.draft} Entwürfe / ${content.published} publiziert (${content.total} gesamt)`);
  }

  console.log('');

  // Empfehlung
  console.log('Empfehlung:');
  if (totalRaw === 0) {
    console.log('  Inbox leer. Pipelines laufen lassen: npm run collect-all && npm run evaluate-all');
  } else if (totalHighScore > 0) {
    console.log(`  ${totalHighScore} High-Score Brief(e) warten. Topic-Generator starten: "Themen vorschlagen"`);
  } else {
    console.log(`  ${totalRaw} Brief(e) in der Inbox. Pipelines laufen lassen für frische Kandidaten.`);
  }
}

main();
