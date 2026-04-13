# CLAUDE.md: Instructions for Claude Code in this repo

## What this repo is

A standalone toolkit: three content collection pipelines (Twitter via Grok, Reddit via public JSON, RSS via XML) plus three scorer skills that read `positioning.md` and rank inbox items by content potential.

The repo is a lead magnet. It should be self-explanatory and run cleanly without any of the original author's internal data.

## Hard rules

- **Never commit `positioning.md`, `prompt.txt`, `config.json`, `inbox/`, or `.env`.** Those are user-specific. Only the `.example.*` versions are tracked. The `.gitignore` already enforces this. Don't relax it.
- **Don't add the original author's brand details, ICPs, or framework names anywhere in this repo.** Everything must read as generic-but-useful, with placeholders the user fills in.
- **Don't pull in dependencies from the parent monorepo.** This repo must build and run standalone.

## Repo layout

```
pipelines/{twitter,reddit,rss}/feed.ts    # Collection scripts
pipelines/twitter/prompt.example.txt       # Template for Grok prompt
pipelines/reddit/config.example.json       # Template subreddit list
pipelines/rss/config.example.json          # Template RSS feeds
.claude/skills/{tweet,reddit,news}-scorer/SKILL.md   # Scoring skills
positioning.example.md                     # Template the user fills in
inbox/                                     # Output, gitignored
```

## How the pieces fit

1. User edits `positioning.md`, `prompt.txt`, and the two `config.json` files
2. User runs `npm run twitter` / `reddit` / `rss` (or all three on a cron)
3. New items land in `inbox/{twitter,reddit,rss}/feed.csv` with `scored = false`
4. User invokes a scorer via `claude -p "Use the tweet-scorer skill on inbox/twitter/feed.csv"`
5. Scorer reads `positioning.md`, scores each unscored row, writes the score back, and dumps JSON briefs for high-scoring items

The scorers run through the user's Claude Code subscription. They should never call the Anthropic API directly or assume an API key is set.

## When the user asks you to add a new pipeline

Follow the existing pattern:
- `pipelines/<source>/feed.ts` with a `feed.csv` output and dedup against existing URLs
- `pipelines/<source>/config.example.json` if the source needs configuration
- A matching `.claude/skills/<source>-scorer/SKILL.md` that loads `positioning.md` and follows the same scoring contract
- Add an entry to `package.json` scripts and update README.md

Keep dependencies minimal. Current footprint is `dotenv` + `fast-xml-parser`. Don't add a framework to do something three lines of `fetch` can handle.

## When the user asks you to score items

1. Check that `positioning.md` exists. If not, stop and ask the user to copy `positioning.example.md` and fill it in.
2. Read the relevant CSV, find rows where `scored = false`
3. Apply the skill's scoring criteria
4. Write scores back to the CSV
5. Write JSON briefs for items above threshold

## What this repo is NOT

- Not a content management system. It collects and scores; it does not write posts or publish.
- Not a Twitter scraper. It uses xAI's official API.
- Not an opinion on what good content is. That lives in `positioning.md`, which the user owns.
