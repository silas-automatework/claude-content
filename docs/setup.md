# Setup walkthrough

Five minutes to a working pipeline. Maybe ten if you take `positioning.md` seriously, which you should.

## The fast path: let the onboard skill do it

```bash
npm install
claude
```

In Claude Code, say: **"onboard me"**

The skill interviews you about your positioning, suggests subreddits and RSS feeds based on your answers, and writes all the config files. Skip the rest of this document if that works for you.

If you'd rather do it manually, read on.

## 1. Configure your positioning (the most important step)

```bash
cp positioning.example.md positioning.md
```

Open `positioning.md` and fill it in. **Be specific.** "B2B founders" is too vague. "Founders of 10-50 employee German service businesses who can't take a vacation" is useful.

The evaluators load this file every time they run. Vague positioning = vague scoring = the same overwhelm you're trying to escape.

## 2. Configure each pipeline

### Twitter

```bash
cp .env.example .env
# Add XAI_API_KEY (default source), or set TWITTER_SOURCE=xquik
# and add XQUIK_API_KEY (get one at https://xquik.com)

cp pipelines/twitter/prompt.example.txt pipelines/twitter/prompt.txt
# Edit the prompt to describe what you want Grok to find
```

The prompt controls what Twitter pulls. For xAI it may be descriptive; for Xquik, use X search terms and operators. Be specific about topics, accounts, and exclusions.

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

## 3. Collect

```bash
npm run twitter-feed     # or: reddit-feed, rss-feed
npm run collect-all      # all three
```

Each run appends new items to `inbox/<source>/feed.csv` and skips duplicates. This stage is just HTTP, no Claude involved.

## 4. Evaluate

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

## 5. Browse the briefs

```bash
npm run unreacted-twitter     # or: unreacted-reddit, unreacted-rss
```

Lists every brief in the inbox where `reaction_written: false`, sorted by score, with the body of the brief. Pick one, write a post, then either delete the brief or set `reaction_written: true` in the frontmatter.

Briefs you've already seen are filtered out on subsequent runs (tracked via `briefed_at` in the frontmatter — the scanner stamps it after printing). To see everything without mutating anything, pass `--peek`. To resurface a brief, delete its `briefed_at` field.

## 6. Topics generieren

Öffne Claude Code im Repo und sage:

```
Themen vorschlagen
```

Der `topic-generator` Skill:
1. Synchronisiert die Inbox (`npm run sync-used --apply`)
2. Scannt alle Inbox-Ordner nach ungenutzten High-Score-Briefs
3. Prüft deine letzten Posts in `content/` für Format-Rotation
4. Präsentiert 5-10 Topic-Vorschläge mit Hook-Idee, Format, Funnel-Stufe und Source

Du wählst einen Topic, der Skill übergibt an den `linkedin-writer`.

## 7. Post schreiben

Du kannst den Writer direkt oder über den Topic-Generator aufrufen:

```
Schreib einen Post zu [Topic]
Mach was aus inbox/reddit/2026-01-25-file.md
```

Der `linkedin-writer` Skill:
1. Lädt `positioning.md` für deinen Tone of Voice
2. Bestimmt das Format (Story, Framework, Contrarian Take, etc.)
3. Entwickelt 3-5 Hook-Varianten, du wählst
4. Schreibt den kompletten Post mit Quality-Check
5. Speichert nach `content/<date>-<slug>/post.md`

Die Reference-Docs unter `.claude/skills/linkedin-writer/_reference/` enthalten Frameworks für Hooks, Storytelling und LinkedIn-Plattform-Wissen. Der Skill lädt sie automatisch.

## 8. Pipeline-Status

```bash
npm run status            # Überblick: Inbox-Briefs, Drafts, Empfehlung
npm run sync-used         # Dry-Run: was würde als used markiert
npm run sync-used-apply   # Inbox-Briefs die in Posts verwendet wurden markieren
```

## 9. Content organisieren

Posts werden gespeichert in:
```
content/
  2026-04-15-hook-idee/
    post.md               # Draft mit Frontmatter
  published/              # Fertige Posts hierhin verschieben
```

Die Frontmatter-Felder (`status`, `source_files`, `published_at`) steuern den Lifecycle. `sync-used` nutzt `source_files` um Inbox-Briefs als verbraucht zu markieren.

Template: `content/TEMPLATE.md`

## 10. Automate it (optional)

Drop the pipelines into a cron. Two-stage pattern (collect first, evaluate after a short delay) so collection doesn't block on the slower Claude calls:

```cron
# Monday and Thursday: collect at 8:00, evaluate at 8:10
0  8 * * 1,4 cd /path/to/claude-content && npm run collect-all  >> /tmp/claude-content.log 2>&1
10 8 * * 1,4 cd /path/to/claude-content && npm run evaluate-all >> /tmp/claude-content.log 2>&1
```

## Troubleshooting

**`prompt.txt not found`** means you skipped step 3 for the Twitter pipeline. Copy the example file.

**`config.json not found`** means the same, but for Reddit or RSS.

**`XAI_API_KEY not set`** means the default Twitter source has no credential. Add it, or set `TWITTER_SOURCE=xquik` with `XQUIK_API_KEY`.

**`Unsupported TWITTER_SOURCE`** means the value is not `xai` or `xquik`.

**`positioning.md not found`** (from an evaluator) means you should copy `positioning.example.md` to `positioning.md` and fill it in. Without it, scoring is meaningless and the evaluator will refuse to run.

**`Could not parse Claude response as JSON`** usually means the headless Claude session returned prose instead of a JSON array. Re-run; if it persists, check that your `positioning.md` is well-formed and not enormous.

**Reddit returns 429 (rate limited)** means you should bump `request_delay_ms` in `config.json`. Reddit's public endpoints are generous but not infinite.

**`claude: command not found`** means Claude Code isn't installed or isn't in your PATH. See https://docs.claude.com/claude-code for installation.
