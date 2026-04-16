/**
 * Sync Used — Inbox-Briefs als verbraucht markieren
 *
 * Scannt content/ nach Posts mit source_files im Frontmatter,
 * matched gegen inbox/ Briefs, und markiert diese als status: used.
 *
 * Usage:
 *   npm run sync-used              # Dry-Run (zeigt was sich ändern würde)
 *   npm run sync-used -- --apply   # Tatsächlich ändern
 */

import * as fs from 'fs';
import * as path from 'path';
import matter from 'gray-matter';

const CONTENT_DIR = process.env['CONTENT_DIR'] || path.join(process.cwd(), 'content');
const INBOX_DIR = process.env['INBOX_DIR'] || path.join(process.cwd(), 'inbox');
const apply = process.argv.includes('--apply');

interface PostInfo {
  slug: string;
  sourceFiles: string[];
}

function findPosts(): PostInfo[] {
  if (!fs.existsSync(CONTENT_DIR)) return [];

  const posts: PostInfo[] = [];

  const entries = fs.readdirSync(CONTENT_DIR, { withFileTypes: true });
  const dirs = ['', 'published'];

  for (const dir of dirs) {
    const scanDir = dir ? path.join(CONTENT_DIR, dir) : CONTENT_DIR;
    if (!fs.existsSync(scanDir)) continue;

    const items = fs.readdirSync(scanDir, { withFileTypes: true });
    for (const item of items) {
      if (!item.isDirectory()) continue;
      if (item.name === 'published') continue;

      const postFile = path.join(scanDir, item.name, 'post.md');
      if (!fs.existsSync(postFile)) continue;

      const content = fs.readFileSync(postFile, 'utf-8');
      const { data } = matter(content);

      const sourceFiles = data['source_files'];
      if (!Array.isArray(sourceFiles) || sourceFiles.length === 0) continue;

      posts.push({
        slug: item.name,
        sourceFiles,
      });
    }
  }

  return posts;
}

function markUsed(inboxPath: string, postSlug: string): boolean {
  // Resolve relative paths against cwd
  const fullPath = path.isAbsolute(inboxPath)
    ? inboxPath
    : path.join(process.cwd(), inboxPath);

  if (!fs.existsSync(fullPath)) {
    console.log(`  Warnung: ${inboxPath} existiert nicht, übersprungen`);
    return false;
  }

  const content = fs.readFileSync(fullPath, 'utf-8');
  const parsed = matter(content);

  if (parsed.data['status'] === 'used' && parsed.data['used_in'] === postSlug) {
    return false; // Already marked
  }

  if (apply) {
    parsed.data['status'] = 'used';
    parsed.data['used_in'] = postSlug;
    parsed.data['reaction_written'] = true;
    fs.writeFileSync(fullPath, matter.stringify(parsed.content, parsed.data), 'utf-8');
  }

  return true;
}

function main(): void {
  console.log(`=== Sync Used ${apply ? '(APPLY)' : '(DRY RUN)'} ===\n`);

  const posts = findPosts();

  if (posts.length === 0) {
    console.log('Keine Posts mit source_files gefunden.');
    return;
  }

  let totalMarked = 0;

  for (const post of posts) {
    for (const sourceFile of post.sourceFiles) {
      const changed = markUsed(sourceFile, post.slug);
      if (changed) {
        const prefix = apply ? 'Markiert' : 'Würde markieren';
        console.log(`  ${prefix}: ${sourceFile} -> used_in: ${post.slug}`);
        totalMarked++;
      }
    }
  }

  console.log('');
  if (totalMarked === 0) {
    console.log('Alles synchron. Keine Änderungen nötig.');
  } else if (apply) {
    console.log(`${totalMarked} Inbox-Brief(e) als used markiert.`);
  } else {
    console.log(`${totalMarked} Inbox-Brief(e) würden markiert. Nutze --apply um zu schreiben.`);
  }
}

main();
