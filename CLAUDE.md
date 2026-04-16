# CLAUDE.md: Instructions for Claude Code in this repo

## What this repo is

Ein standalone Toolkit: drei Content-Collection-Pipelines (Twitter via Grok, Reddit via public JSON, RSS via XML), drei Scorer, ein Topic-Generator und ein LinkedIn-Writer. Von der Quelle bis zum fertigen Post.

## Hard rules

- **Never commit `positioning.md`, `prompt.txt`, `config.json`, `inbox/`, `content/` (except TEMPLATE.md), or `.env`.** Those are user-specific. Only the `.example.*` versions are tracked. The `.gitignore` already enforces this. Don't relax it.
- **This repo must build and run standalone.** No external dependencies beyond what's in package.json.

## Repo layout

```
pipelines/
  twitter/{feed.ts, evaluate.ts, prompt.example.txt}
  reddit/{feed.ts, evaluate.ts, config.example.json}
  rss/{feed.ts, evaluate.ts, config.example.json}
  _shared/
    unreacted.ts              # Inbox-Scanner mit briefed_at-Tracking
    sync-used.ts              # Inbox-Briefs als verbraucht markieren
    status.ts                 # Pipeline-Überblick
.claude/skills/
  onboard/SKILL.md            # interactive setup
  tweet-scorer/SKILL.md       # embedded by pipelines/twitter/evaluate.ts
  reddit-scorer/SKILL.md      # embedded by pipelines/reddit/evaluate.ts
  news-scorer/SKILL.md        # embedded by pipelines/rss/evaluate.ts
  topic-generator/SKILL.md    # Content-Ideation aus Inbox
  linkedin-writer/SKILL.md    # LinkedIn Post schreiben
    _reference/               # Hook-Frameworks, Storytelling, LinkedIn-Essentials
docs/
  setup.md                    # Setup-Anleitung
  content-strategy.md         # Funnel, Kategorien, Rotation
  content-formats.md          # Wiederholbare Formate
positioning.example.md        # template the user fills in
inbox/                        # CSVs + scored markdown briefs, gitignored
content/                      # geschriebene Posts, gitignored
  TEMPLATE.md                 # Post-Template (tracked)
```

## How the pieces fit

Two-stage flow:

**Collection** (`pipelines/<source>/feed.ts`):
- Fetches raw items from the source
- Appends to `inbox/<source>/feed.csv` with `scored=false`
- Deduplicates against existing rows

**Evaluation** (`pipelines/<source>/evaluate.ts`):
1. Reads unscored rows from the CSV
2. Enriches if needed (Reddit: fetches full text + top comments via `.json`)
3. Reads `SKILL.md` and `positioning.md`, builds a prompt embedding both
4. Pipes the prompt into `claude -p --output-format json` (one batch at a time)
5. Parses the JSON array of scores returned by the headless Claude session
6. Writes a markdown brief for every item above threshold to `inbox/<source>/`
7. Updates the CSV: `scored=true`, `score=N`

The scorer SKILL.md files are NOT loaded by Claude Code automatically. They're read by the evaluator scripts and embedded into the prompt. This is intentional: it lets evaluation run under cron without an interactive Claude Code session in the repo.

## When the user asks you to add a new pipeline

Mirror the existing pattern:
- `pipelines/<source>/feed.ts` with a `feed.csv` output, dedup against existing URLs, `INBOX_DIR` env var support
- `pipelines/<source>/evaluate.ts` with the same orchestrator structure (read CSV → optional enrichment → embed SKILL.md + positioning.md → `claude -p` → parse JSON → write briefs → update CSV)
- `pipelines/<source>/config.example.json` if the source needs configuration
- A matching `.claude/skills/<source>-scorer/SKILL.md` with scoring criteria and JSON output format
- Add `<source>-feed`, `evaluate-<source>`, and `unreacted-<source>` to `package.json` scripts
- Update README.md and docs/setup.md

Keep dependencies minimal. Current footprint: `dotenv`, `fast-xml-parser`, `gray-matter`. Don't add a framework to do something three lines of `fetch` can handle.

## When the user asks you to score items manually

Normally evaluation runs via `npm run evaluate-<source>`. If the user explicitly wants to score a single item by hand (debugging a brief, testing a scoring change), read the relevant `SKILL.md` and `positioning.md`, apply the criteria, and return a JSON object matching the format in the SKILL.md.

## Content-Erstellung

Der Weg von der Inbox zum fertigen Post:

1. **Pipelines sammeln + bewerten** — `npm run all` (headless, läuft unter cron)
2. **Topics vorschlagen** — `topic-generator` Skill scannt Inbox, schlägt 5-10 Ideen vor
3. **Post schreiben** — `linkedin-writer` Skill entwickelt Hooks, schreibt den Post
4. **Inbox synchronisieren** — `npm run sync-used-apply` markiert verbrauchte Briefs
5. **Überblick** — `npm run status` zeigt Pipeline-Zustand

### When the user asks for topic ideas

Trigger den `topic-generator` Skill. Er scannt die Inbox, lädt `positioning.md` + Strategy-Docs, prüft Rotation, und präsentiert Vorschläge mit Format + Funnel + Source.

### When the user asks to write a post

Trigger den `linkedin-writer` Skill. Er nimmt Topic/Source, entwickelt Hooks, schreibt den Post unter Verwendung von `positioning.md` für TOV, und speichert nach `content/<date>-<slug>/post.md`.

### Frontmatter-Konventionen

**Inbox-Briefs:**
- `status: raw` — verfügbar für Topic-Generator
- `status: used` — bereits in einem Post verarbeitet
- `reaction_written: true` — Reaction wurde geschrieben
- `briefed_at: YYYY-MM-DD` — wurde dem User bereits angezeigt (unreacted.ts)

**Content-Posts:**
- `status: draft` — Entwurf
- `status: published` — veröffentlicht
- `source_files: [...]` — Pfade zu Inbox-Briefs (für sync-used)

## When the user asks "how do I get started"

Tell them to run `npm install` and then say "onboard me" inside Claude Code in the repo. The `onboard` skill walks them through positioning, picks subreddits and RSS feeds based on their answers, and writes all the config files. Don't make them stare at empty templates.

## What this repo is NOT

- Not a Twitter scraper. It uses xAI's official API (Grok with `x_search` tool).
- Not an opinion on what good content is. That lives in `positioning.md`, which the user owns.
- Not a publishing tool. It helps you write posts; you publish them yourself.
