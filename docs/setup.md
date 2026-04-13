# Setup walkthrough

Five minutes to a working pipeline. Maybe ten if you take `positioning.md` seriously, which you should.

## The fast path: let the onboard skill do it

```bash
git clone https://github.com/[you]/content-pipelines
cd content-pipelines
npm install
claude
```

In Claude Code, say: **"onboard me"**

The skill interviews you about your positioning, suggests subreddits and RSS feeds based on your answers, and writes all the config files. Skip the rest of this document if that works for you.

If you'd rather do it manually, read on.

## 1. Install

```bash
git clone https://github.com/[you]/content-pipelines
cd content-pipelines
npm install
```

## 2. Configure your positioning (the most important step)

```bash
cp positioning.example.md positioning.md
```

Open `positioning.md` and fill it in. **Be specific.** "B2B founders" is too vague. "Founders of 10-50 employee German service businesses who can't take a vacation" is useful.

The scorer skills load this file every time they run. Vague positioning = vague scoring = the same overwhelm you're trying to escape.

## 3. Configure each pipeline

### Twitter

```bash
cp .env.example .env
# Add your XAI_API_KEY (get one at https://x.ai)

cp pipelines/twitter/prompt.example.txt pipelines/twitter/prompt.txt
# Edit the prompt to describe what you want Grok to find
```

The prompt is the only thing that controls what Twitter pulls. Treat it like a search query: be specific about topics, audience, and what you do NOT want.

### Reddit

```bash
cp pipelines/reddit/config.example.json pipelines/reddit/config.json
# Edit the subreddit list, sort order, and minimum score thresholds
```

No API key needed. The script hits the public `.json` endpoints (e.g. `https://old.reddit.com/r/<sub>/top.json`).

Tip: change the `user_agent` string to include your own Reddit username (Reddit's API guidelines ask for it).

### RSS

```bash
cp pipelines/rss/config.example.json pipelines/rss/config.json
# Edit the feed list
```

No keys needed. The included examples are decent starters for tech/AI; replace with your own.

## 4. Run a pipeline

```bash
npm run twitter
# or: npm run reddit
# or: npm run rss
# or: npm run all
```

Each run appends new items to `inbox/<source>/feed.csv` and skips duplicates.

## 5. Score the inbox

You need [Claude Code](https://docs.claude.com/claude-code) installed. Then from the project root:

```bash
claude -p "Use the tweet-scorer skill to score all unscored items in inbox/twitter/feed.csv"
```

Or for the other two:

```bash
claude -p "Use the reddit-scorer skill on inbox/reddit/feed.csv"
claude -p "Use the news-scorer skill on inbox/rss/feed.csv"
```

Claude Code auto-loads the SKILL.md files in `.claude/skills/`. The scoring runs through your Claude Code subscription. No API tokens consumed.

After scoring, the CSV has a `score` column filled in for each row, and any item above threshold also gets a JSON brief saved next to the CSV.

## 6. Automate it (optional)

Drop the pipelines into a cron:

```cron
# Every weekday morning at 7am
0 7 * * 1-5 cd /path/to/content-pipelines && npm run all >> /tmp/content-pipelines.log 2>&1
```

You can also chain the scorer into the cron, but most people prefer to run scoring manually so they can read the briefs the same morning.

## Troubleshooting

**`prompt.txt not found`** means you skipped step 3 for the Twitter pipeline. Copy the example file.

**`config.json not found`** means the same, but for Reddit or RSS.

**`XAI_API_KEY not set`** means you didn't fill in `.env`. The Twitter pipeline needs a Grok API key; Reddit and RSS do not.

**`positioning.md does not exist`** (from a scorer) means you should copy `positioning.example.md` to `positioning.md` and fill it in. Without it, scoring is meaningless and the scorer will refuse to run.

**Reddit returns 429 (rate limited)** means you should bump `request_delay_ms` in `config.json`. Reddit's public endpoints are generous but not infinite.
