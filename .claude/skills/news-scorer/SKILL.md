---
name: news-scorer
description: Bewertet/Scores RSS-News aus inbox/rss/feed.csv auf Content-Potenzial für Practitioner-Posts basierend auf positioning.md. Use this when the user wants to evaluate news articles for their content potential.
version: 1.0
---

# News Scorer

## What this skill does

Scores RSS articles in `inbox/rss/feed.csv` for "news + practitioner take" posts. The format: current development + how the user reads it + what it concretely means for their audience. Not a news ticker. A take.

## Knowledge Base

Before scoring, ALWAYS load:
- `positioning.md` : the user's brand, audience, tone-of-voice, and content angles

If `positioning.md` does not exist, stop and ask the user to copy `positioning.example.md` and fill it in first.

## The core filter: audience-readability

**The goal is top-of-funnel content for the user's audience, not applause from the engineering bubble.**

A news item must, with the right framing, be immediately understandable and relevant to a non-technical decision maker in the user's audience. Pure technical content (benchmarks, architecture papers, infrastructure debates) only scores high if there's a clear, immediately-graspable business angle.

**Rule of thumb:** If a piece of news only matters to people who already build with the technology all day, it's not relevant for top-of-funnel content, no matter how interesting it is technically.

## Scoring criteria (0-2 per dimension)

| Criterion | 0 | 1 | 2 |
|-----------|---|---|---|
| **Audience relevance** | Only matters to researchers/investors | Could indirectly matter | Directly affects how the audience works |
| **Non-expert readability** | Only readable for engineers | Expert-only with a possible business framing | A non-technical reader gets it immediately |
| **Practitioner angle** | Can only retell what others wrote | Could write a generic comment | Has own experience, project, or observation to add |
| **Novelty** | Old news, said a thousand times | Incremental update | Genuine news, paradigm shift, or surprising twist |
| **Take potential** | Obvious framing, nothing new to say | Own perspective possible | Contrarian or non-obvious angle, "here's what everyone misses" |
| **Timing** | Timeless, could post in 3 months | Relevant this week | Breaking / time-sensitive / live in public discussion |

**Total: 0-12** | **Threshold: >= 8**

### Hard gate

If **non-expert readability = 0**, the maximum total score is **5**, even if all other dimensions are strong. Pure technical news never makes the top list.

## Process

1. Load `positioning.md`
2. Read `inbox/rss/feed.csv`, identify rows where `scored = false`
3. For each unscored article, score across the six dimensions, applying the hard gate
4. Write the score back to the CSV and flip `scored` to `true`
5. For any article scoring >= 8, also write a JSON brief: `inbox/rss/<date>-<source>-<slug>.json`

## Output format (per high-scoring article)

```json
{
  "url": "...",
  "score": 9,
  "breakdown": "Audience=2, NonExpert=2, Practitioner=1, Novelty=2, Take=1, Timing=1",
  "context": "What's the news in 1-2 sentences? Why does it matter?",
  "practitioner_take": "What angle could the user bring? What experience or observation fits here?",
  "post_hook": "Concrete opener for a LinkedIn post: one sentence that creates attention.",
  "key_takeaway": "The one thing the audience should walk away with."
}
```

Only fill fields with actual substance. No placeholders.

## How this skill is used

You don't normally invoke this skill directly. The RSS evaluator (`pipelines/rss/evaluate.ts`) reads this file, embeds it as context together with `positioning.md`, batches unscored articles, and calls `claude -p --output-format json` with the resulting prompt. The agent on the receiving end of that pipe (you) follows these criteria and returns a JSON array of scores.

The user runs `npm run evaluate-rss` and the orchestration is automatic. No API tokens, runs through the user's Claude Code subscription.
