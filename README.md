# Content Pipelines

> Never run out of content ideas. Three pipelines pull raw material from Twitter, Reddit, and RSS every morning. Three Claude Code skills score the inbox against your positioning. You wake up to a pre-ranked list of what's worth writing about.

This is the system that powers my LinkedIn content. The collection part is easy. Anyone can build an RSS reader. The leverage is in the scoring layer: skills that know your positioning, your audience, and your taste, so you don't open a folder of 200 tweets every morning and quit.

## What's in the box

```
content-pipelines/
├── pipelines/
│   ├── twitter/   → asks Grok (via xAI API) to find tweets matching your prompt
│   ├── reddit/    → fetches curated subreddits via the public .json endpoints
│   └── rss/       → classic feed parser for newsletters and blogs
├── .claude/skills/
│   ├── onboard/         → interactive setup, walks you through positioning + configs
│   ├── tweet-scorer/    → scores tweets against your positioning
│   ├── reddit-scorer/   → scores Reddit threads against your positioning
│   └── news-scorer/     → scores RSS articles for "practitioner take" potential
├── positioning.example.md   → fill this in once, the scorers load it every run
└── inbox/                   → CSV + JSON output, gitignored
```

## How it works

**Step 1: Collection (3 pipelines, fully automated):**

- **Twitter** runs through Grok via the xAI Responses API with the `x_search` tool. Grok is the only model with native access to live X. You write a prompt describing what you're looking for, Grok runs the search and returns the posts.
- **Reddit** uses the public `.json` endpoints. No API key, no OAuth. Pick your subreddits in `config.json` and it fetches the top N posts per sub.
- **RSS** is a classic XML feed parser. Drop URLs into `config.json`, get articles back.

All three deduplicate against the local CSV so you can run them on a cron without re-collecting the same items.

**Step 2: Scoring (3 Claude Code skills, runs through your subscription):**

Each scorer is a Claude Code skill that knows your positioning, your audience, and your tone of voice (from `positioning.md`). You invoke them headless via `claude -p`, which runs through your Claude Code subscription. **No API tokens consumed**. You can score hundreds of items per day at zero marginal cost.

```bash
claude -p "Use the tweet-scorer skill to score all unscored items in inbox/twitter/feed.csv"
```

The scorer reads the CSV, evaluates each item across six dimensions (relevance, original angle, identification, shareability, content potential, framework fit), writes the score back, and dumps a JSON brief for any item above threshold.

**Step 3: You pick:**

You open the inbox folder, see three to ten pre-ranked items with reasoning attached, and pick the one you want to write about. No more morning scroll-paralysis.

## Setup

```bash
git clone https://github.com/[you]/content-pipelines
cd content-pipelines
npm install
```

Then open Claude Code in the repo and say:

> onboard me

The `onboard` skill walks you through positioning, picks subreddits and RSS feeds based on your audience, and writes all the config files for you. Five to ten minutes, no template-staring.

If you'd rather set it up manually, the templates are all there:

```bash
cp .env.example .env                                       # add XAI_API_KEY for Twitter
cp positioning.example.md positioning.md                   # fill in your brand & audience
cp pipelines/twitter/prompt.example.txt pipelines/twitter/prompt.txt
cp pipelines/reddit/config.example.json pipelines/reddit/config.json
cp pipelines/rss/config.example.json pipelines/rss/config.json
```

Then run a pipeline:

```bash
npm run twitter   # or: reddit, rss, all
```

And score the inbox:

```bash
claude -p "Use the tweet-scorer skill on inbox/twitter/feed.csv"
```

Full setup walkthrough in [docs/setup.md](docs/setup.md).

## Requirements

- Node.js 20+
- An xAI API key (only for the Twitter pipeline. Reddit and RSS need nothing)
- A Claude Code subscription (for running the scorers headless via `claude -p`)

## The honest part

Pipelines without the scoring layer are just a fancier RSS reader. The real value is `positioning.md` + the skills that read it. Spend ten minutes on `positioning.md` before you run anything. Vague positioning = vague scoring = the same overwhelm you're trying to escape.

## Who built this

Built by [Silas Schüttel](https://automatework.de). I run an AI & automation consultancy and use this system to source the content for my own LinkedIn presence. If you build something useful with it, I'd love to hear about it.
