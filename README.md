# Content Pipelines

> Never run out of content ideas. Three pipelines pull raw material from Twitter, Reddit, and RSS every morning. Three Claude Code skills score the inbox against your positioning. You wake up to a folder of pre-ranked briefs with a hook, an angle, and a reason to write.

This is the system that powers my LinkedIn content. The collection part is easy. Anyone can build an RSS reader. The leverage is in the scoring layer: skills that know your positioning, your audience, and your taste, so you don't open a folder of 200 tweets every morning and quit.

## What's in the box

```
claude-content/
├── pipelines/
│   ├── twitter/   → asks Grok (via xAI API) to find tweets matching your prompt
│   ├── reddit/    → fetches curated subreddits via the public .json endpoints
│   └── rss/       → classic feed parser for newsletters and blogs
├── .claude/skills/
│   ├── onboard/         → interactive setup, walks you through positioning + configs
│   ├── tweet-scorer/    → scoring criteria for tweets
│   ├── reddit-scorer/   → scoring criteria for Reddit threads
│   └── news-scorer/     → scoring criteria for RSS articles
├── positioning.example.md   → fill this in once, the scorers load it every run
└── inbox/                   → CSVs + scored markdown briefs, gitignored
```

## How it works

Two stages: **collection** (cheap, fast, just HTTP) and **evaluation** (Claude Code reads each item, scores it, writes a brief if it's worth writing about).

### Stage 1: Collection

```bash
npm run twitter-feed     # asks Grok to find tweets via xAI API
npm run reddit-feed      # hits public .json endpoints of your subreddits
npm run rss-feed         # parses your RSS/Atom feeds
```

Each script appends new items to `inbox/<source>/feed.csv` and skips duplicates. Run them on a cron and you have a steady stream of raw material.

- **Twitter** runs through Grok via the xAI Responses API with the `x_search` tool. Grok is the only model with native access to live X. You write a prompt describing what you're looking for, Grok runs the search and returns the posts.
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

### Stage 3: You pick

You open `inbox/<source>/` and see a folder of markdown briefs sorted by score. Each one has a context note, a content idea, and a list of reaction angles. Pick one, write the post, set `reaction_written: true` in the frontmatter (or use `npm run unreacted-<source>` to see what's still open).

## Setup

```bash
git clone https://github.com/silas-automatework/claude-content
cd claude-content
npm install
```

Then open Claude Code in the repo and say:

> onboard me

The `onboard` skill walks you through positioning, picks subreddits and RSS feeds based on your audience, and writes all the config files for you. Five to ten minutes, no template-staring.

If you'd rather set it up manually:

```bash
cp .env.example .env                                       # add XAI_API_KEY for Twitter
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

## Requirements

- Node.js 20+
- An xAI API key (only for the Twitter pipeline. Reddit and RSS need nothing)
- A Claude Code subscription (the evaluators call `claude -p` headless to score, no API tokens)

## The honest part

Pipelines without the scoring layer are just a fancier RSS reader. The real value is `positioning.md` + the skills that read it. Spend ten minutes on `positioning.md` before you run anything. Vague positioning = vague scoring = the same overwhelm you're trying to escape.

## Who built this

Built by [Silas Schüttel](https://automatework.de). I run an AI & automation consultancy and use this exact system (with my own positioning) to source the content for my own LinkedIn presence. If you build something useful with it, I'd love to hear about it.
