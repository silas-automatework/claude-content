# Setup walkthrough

Five minutes to a working pipeline. Maybe ten if you take `positioning.md` seriously, which you should.

## The fast path: let the onboard skill do it

```bash
git clone https://github.com/silas-automatework/claude-content
cd claude-content
npm install
claude
```

In Claude Code, say: **"onboard me"**

The skill interviews you about your positioning, suggests subreddits and RSS feeds based on your answers, and writes all the config files. Skip the rest of this document if that works for you.

If you'd rather do it manually, read on.

## 1. Install

```bash
git clone https://github.com/silas-automatework/claude-content
cd claude-content
npm install
```

## 2. Configure your positioning (the most important step)

```bash
cp positioning.example.md positioning.md
```

Open `positioning.md` and fill it in. **Be specific.** "B2B founders" is too vague. "Founders of 10-50 employee German service businesses who can't take a vacation" is useful.

The evaluators load this file every time they run. Vague positioning = vague scoring = the same overwhelm you're trying to escape.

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

## 4. Collect

```bash
npm run twitter-feed     # or: reddit-feed, rss-feed
npm run collect-all      # all three
```

Each run appends new items to `inbox/<source>/feed.csv` and skips duplicates. This stage is just HTTP, no Claude involved.

## 5. Evaluate

You need [Claude Code](https://docs.claude.com/claude-code) installed and signed in.

```bash
npm run evaluate-twitter      # or: evaluate-reddit, evaluate-rss
npm run evaluate-all          # all three
```

What happens during evaluation:

1. The evaluator reads unscored rows from the CSV
2. For Reddit, it also fetches full post text and top comments via the public `.json` endpoint
3. It builds a prompt that embeds the matching `SKILL.md` and your `positioning.md`
4. It pipes that prompt into `claude -p --output-format json` (Claude Code in headless mode)
5. The headless Claude session reads the prompt, scores each item, returns a JSON array
6. For every item above the threshold, the evaluator writes a markdown brief to `inbox/<source>/<date>-<slug>.md` with a structured frontmatter and sections for context, content idea, and reaction angles
7. The CSV is updated with the score and `scored=true`

**No API tokens consumed.** The evaluators run through your local Claude Code subscription.

Default thresholds (override via env var):

- Twitter: `SCORE_THRESHOLD_TWITTER=6`
- Reddit: `SCORE_THRESHOLD_REDDIT=7`
- RSS: `SCORE_THRESHOLD_RSS=8`

## 6. Browse the briefs

```bash
npm run unreacted-twitter     # or: unreacted-reddit, unreacted-rss
```

Lists every brief in the inbox where `reaction_written: false`, sorted by score, with the body of the brief. Pick one, write a post, then either delete the brief or set `reaction_written: true` in the frontmatter.

## 7. Automate it (optional)

Drop the pipelines into a cron. Two-stage pattern (collect first, evaluate after a short delay) so collection doesn't block on the slower Claude calls:

```cron
# Monday and Thursday: collect at 8:00, evaluate at 8:10
0  8 * * 1,4 cd /path/to/claude-content && npm run collect-all  >> /tmp/claude-content.log 2>&1
10 8 * * 1,4 cd /path/to/claude-content && npm run evaluate-all >> /tmp/claude-content.log 2>&1
```

## Troubleshooting

**`prompt.txt not found`** means you skipped step 3 for the Twitter pipeline. Copy the example file.

**`config.json not found`** means the same, but for Reddit or RSS.

**`XAI_API_KEY not set`** means you didn't fill in `.env`. The Twitter pipeline needs a Grok API key; Reddit and RSS do not.

**`positioning.md not found`** (from an evaluator) means you should copy `positioning.example.md` to `positioning.md` and fill it in. Without it, scoring is meaningless and the evaluator will refuse to run.

**`Could not parse Claude response as JSON`** usually means the headless Claude session returned prose instead of a JSON array. Re-run; if it persists, check that your `positioning.md` is well-formed and not enormous.

**Reddit returns 429 (rate limited)** means you should bump `request_delay_ms` in `config.json`. Reddit's public endpoints are generous but not infinite.

**`claude: command not found`** means Claude Code isn't installed or isn't in your PATH. See https://docs.claude.com/claude-code for installation.
