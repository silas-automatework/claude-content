# Content Pipelines

> Never run out of content ideas. Three pipelines pull raw material from Twitter, Reddit, and RSS every morning. Three Claude Code skills score the inbox against your positioning. A topic generator picks the best candidates. A LinkedIn writer turns them into posts. From raw feed to finished draft, inside Claude Code.

The collection part is easy. Anyone can build an RSS reader. The leverage is in the scoring layer and the writing skills: they know your positioning, your audience, and your taste, so you don't open a folder of 200 tweets every morning and quit.

## What's in the box

```
claude-content/
├── pipelines/
│   ├── twitter/         → collects matching posts through xAI or Xquik
│   ├── reddit/          → fetches curated subreddits via the public .json endpoints
│   ├── rss/             → classic feed parser for newsletters and blogs
│   └── _shared/         → unreacted scanner, sync-used, pipeline status
├── .claude/skills/
│   ├── onboard/         → interactive setup, walks you through positioning + configs
│   ├── tweet-scorer/    → scoring criteria for tweets
│   ├── reddit-scorer/   → scoring criteria for Reddit threads
│   ├── news-scorer/     → scoring criteria for RSS articles
│   ├── topic-generator/ → scans inbox, proposes content ideas with format + angle
│   └── linkedin-writer/ → writes LinkedIn posts with hook development + quality checks
│       └── _reference/  → hooks, storytelling craft, LinkedIn platform essentials
├── docs/                → content strategy, formats, setup guide
├── positioning.example.md   → fill this in once, skills load it every run
├── inbox/                   → CSVs + scored markdown briefs, gitignored
└── content/                 → your written posts, gitignored (except TEMPLATE.md)
```

## How it works

Two stages: **collection** (cheap, fast, just HTTP) and **evaluation** (Claude Code reads each item, scores it, writes a brief if it's worth writing about).

### Stage 1: Collection

```bash
npm run twitter-feed     # collects matching X posts through the configured source
npm run reddit-feed      # hits public .json endpoints of your subreddits
npm run rss-feed         # parses your RSS/Atom feeds
```

Each script appends new items to `inbox/<source>/feed.csv` and skips duplicates. Run them on a cron and you have a steady stream of raw material.

- **Twitter** uses Grok via the xAI Responses API by default. Set `TWITTER_SOURCE=xquik` and `XQUIK_API_KEY` to use the [Xquik X search API](https://xquik.com) instead. Both sources normalize posts into the same CSV format.
- **Reddit** uses the public `.json` endpoints. No API key, no OAuth. Pick your subreddits in `config.json` and it fetches the top N posts per sub.
- **RSS** is a classic XML feed parser. Drop URLs into `config.json`, get articles back.

### Stage 2: Evaluation

```bash
npm run evaluate-twitter
npm run evaluate-reddit
npm run evaluate-rss
```

Each evaluator is a TypeScript orchestrator that:

1. Reads unscored rows from the CSV
2. Enriches them where useful (Reddit fetches full text + top comments via `.json`)
3. Embeds the matching `SKILL.md` plus your `positioning.md` into a prompt
4. Pipes that into `claude -p --output-format json` (headless mode)
5. Parses the returned JSON array of scores
6. For every item above the threshold: writes a markdown brief to `inbox/<source>/` with frontmatter (`status: raw`, `score`, `reaction_written: false`) and sections for context, content idea, and reaction angles
7. Marks the CSV row as `scored=true` with the score

**No API tokens consumed.** `claude -p` runs through your local Claude Code subscription, so you can score hundreds of items per week at zero marginal cost.

### Stage 3: Topic Generation

```bash
# Inside Claude Code:
"Themen vorschlagen"    # or: "give me topic ideas"
```

The `topic-generator` skill scans your inbox for unused high-score briefs, checks format rotation against your recent posts in `content/`, and presents 5-10 topic proposals with a hook seed, format recommendation, funnel stage, and source reference.

### Stage 4: Writing

```bash
# Inside Claude Code:
"Schreib einen Post zu Topic 3"    # or: "write a post about [topic]"
```

The `linkedin-writer` skill takes a topic (from the generator or from you directly), develops 3-5 hook variants, writes the full post using your `positioning.md` for tone of voice, runs quality checks, and saves to `content/<date>-<slug>/post.md`.

After writing, source briefs are marked as used. Run `npm run sync-used-apply` to sync, or `npm run status` for a pipeline overview.

### Browsing the inbox

```bash
npm run unreacted-twitter     # or: unreacted-reddit, unreacted-rss
```

Lists briefs you haven't seen yet, sorted by score. After printing, items are marked as seen (via `briefed_at` in frontmatter) so they don't re-appear. Use `--peek` to browse without marking.

## Setup

```bash
npm install
```

Then open Claude Code in the repo and say:

> onboard me

The `onboard` skill walks you through positioning, picks subreddits and RSS feeds based on your audience, and writes all the config files for you. Five to ten minutes, no template-staring.

If you'd rather set it up manually:

```bash
cp .env.example .env                                       # add one Twitter source credential
cp positioning.example.md positioning.md                   # fill in your brand & audience
cp pipelines/twitter/prompt.example.txt pipelines/twitter/prompt.txt
cp pipelines/reddit/config.example.json pipelines/reddit/config.json
cp pipelines/rss/config.example.json pipelines/rss/config.json
```

Then run the full pipeline once:

```bash
npm run all   # collects from all 3 sources, then evaluates everything
```

Or step by step:

```bash
npm run reddit-feed       # collect
npm run evaluate-reddit   # score
npm run unreacted-reddit  # see what's worth writing about
```

Full setup walkthrough in [docs/setup.md](docs/setup.md).

Xquik is an independent third-party service. Not affiliated with X Corp. "Twitter" and "X" are trademarks of X Corp.

## Requirements

- Node.js 20+
- An xAI API key, or an Xquik API key with `TWITTER_SOURCE=xquik` (Twitter pipeline only)
- A Claude Code subscription (the evaluators call `claude -p` headless to score, no API tokens)

## The honest part

Pipelines without the scoring layer are just a fancier RSS reader. The real value is `positioning.md` + the skills that read it. Spend ten minutes on `positioning.md` before you run anything. Vague positioning = vague scoring = the same overwhelm you're trying to escape.

## Who built this

Built by [Silas Schüttel](https://automatework.de).
