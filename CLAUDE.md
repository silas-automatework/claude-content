# CLAUDE.md: Instructions for Claude Code in this repo

## What this repo is

A standalone toolkit: three content collection pipelines (Twitter via Grok, Reddit via public JSON, RSS via XML) plus three TypeScript orchestrators that score the inbox by piping each item through `claude -p` headless mode with the matching scorer skill embedded as context.

The repo is a lead magnet. It should be self-explanatory and run cleanly without any of the original author's internal data.

## Hard rules

- **Never commit `positioning.md`, `prompt.txt`, `config.json`, `inbox/`, or `.env`.** Those are user-specific. Only the `.example.*` versions are tracked. The `.gitignore` already enforces this. Don't relax it.
- **Don't add the original author's brand details, ICPs, or framework names anywhere in this repo.** Everything must read as generic-but-useful, with placeholders the user fills in.
- **Don't pull in dependencies from any parent monorepo.** This repo must build and run standalone.

## Repo layout

```
pipelines/
  twitter/{feed.ts, evaluate.ts, prompt.example.txt}
  reddit/{feed.ts, evaluate.ts, config.example.json}
  rss/{feed.ts, evaluate.ts, config.example.json}
  _shared/unreacted.ts
.claude/skills/
  onboard/SKILL.md            # interactive setup
  tweet-scorer/SKILL.md       # embedded by pipelines/twitter/evaluate.ts
  reddit-scorer/SKILL.md      # embedded by pipelines/reddit/evaluate.ts
  news-scorer/SKILL.md        # embedded by pipelines/rss/evaluate.ts
positioning.example.md        # template the user fills in
inbox/                        # CSVs + scored markdown briefs, gitignored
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

## When the user asks "how do I get started"

Tell them to run `npm install` and then say "onboard me" inside Claude Code in the repo. The `onboard` skill walks them through positioning, picks subreddits and RSS feeds based on their answers, and writes all the config files. Don't make them stare at empty templates.

## What this repo is NOT

- Not a content management system. It collects, scores, and produces briefs; it does not write posts or publish.
- Not a Twitter scraper. It uses xAI's official API (Grok with `x_search` tool).
- Not an opinion on what good content is. That lives in `positioning.md`, which the user owns.
