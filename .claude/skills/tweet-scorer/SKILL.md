---
name: tweet-scorer
description: Bewertet/Scores Tweets aus inbox/twitter/feed.csv auf Content-Fit basierend auf positioning.md. Use this when the user wants to evaluate collected tweets for their content potential.
version: 1.0
---

# Tweet Scorer

## What this skill does

Scores tweets in `inbox/twitter/feed.csv` against the user's positioning. Each tweet gets a 0-11 score with reasoning, so the user can quickly find the few that are worth reacting to or building original content from.

## Knowledge Base

Before scoring, ALWAYS load:
- `positioning.md` : the user's brand, audience, tone-of-voice, and content angles

If `positioning.md` does not exist, stop and ask the user to copy `positioning.example.md` and fill it in first. Without it, scoring is meaningless.

## The core question

The question is NOT "is this tweet inhaltlich relevant for the user?". It is:

**"Can this become a post the user's audience would share?"**

A tweet can be on-topic and still score low if there's no original angle. A tweet can be off-topic and still score high if it's a perfect emotional hook for the user's audience.

## Scoring criteria (0-2 per dimension)

| Criterion | 0 | 1 | 2 |
|-----------|---|---|---|
| **Relevance** | Topic has nothing to do with the user's space | Tangentially related | Directly relevant to the audience |
| **Original Angle** | Could only retweet/agree | Could comment | Can build own story, own thesis, own framework |
| **Identification** | Audience won't recognise themselves | Reminds of known situations | "OMG that's me / my company". Audience feels seen |
| **Shareability** | Nothing surprising or emotional | Interesting but not share-worthy | Absurd / surprising / frustrating enough that people forward it |
| **Content potential** | Only useful as a reaction | Could become a post | Can become a standalone post: graphic idea, framework name, original story |
| **Framework fit** | Doesn't connect to any of the user's frameworks | Vague connection | |

**Total: 0-11** | **Threshold: >= 7**

## Process

1. Load `positioning.md`
2. Read `inbox/twitter/feed.csv`, identify rows where `scored = false`
3. For each unscored tweet, fetch the URL or use the summary, then score across the six dimensions
4. Write the score back to the CSV (the `score` column) and flip `scored` to `true`
5. For any tweet scoring >= 7, also write a JSON brief next to the CSV: `inbox/twitter/<date>-<author>-<slug>.json`

## Output format (per high-scoring tweet)

```json
{
  "url": "https://x.com/...",
  "score": 8,
  "breakdown": "Relevance=2, Angle=2, Identification=2, Shareability=1, Content=2, Framework=0",
  "context": "Why does this perform as content? What's the emotional hook? 1-2 sentences.",
  "content_idea": "Concrete pitch for an original post. The graphic, the concept, or the story angle.",
  "reaction_angles": [
    "Own story to attach: ...",
    "Concept to name: ...",
    "Graphic idea: ..."
  ]
}
```

Only fill fields that have actual substance. No placeholders.

## How this skill is used

You don't normally invoke this skill directly. The Twitter evaluator (`pipelines/twitter/evaluate.ts`) reads this file, embeds it as context together with `positioning.md`, batches unscored tweets, and calls `claude -p --output-format json` with the resulting prompt. The agent on the receiving end of that pipe (you) follows these criteria and returns a JSON array of scores.

The user runs `npm run evaluate-twitter` and the orchestration is automatic. No API tokens, runs through the user's Claude Code subscription.
