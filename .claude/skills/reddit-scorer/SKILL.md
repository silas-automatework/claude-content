---
name: reddit-scorer
description: Bewertet/Scores Reddit-Posts aus inbox/reddit/feed.csv auf Content-Fit basierend auf positioning.md. Use this when the user wants to evaluate collected Reddit posts for their content potential.
version: 1.0
---

# Reddit Scorer

## What this skill does

Scores Reddit posts in `inbox/reddit/feed.csv` against the user's positioning. Reddit is gold for first-person operator stories. This skill surfaces the ones that map cleanly onto the user's audience and content angles.

## Knowledge Base

Before scoring, ALWAYS load:
- `positioning.md` : the user's brand, audience, tone-of-voice, and content angles

If `positioning.md` does not exist, stop and ask the user to copy `positioning.example.md` and fill it in first.

## The core question

**"Can this become a post the user's audience would share?"**

Reddit threads are usually first-person experience reports. Story quality matters more than topical fit. A great story about an absurd process beats a perfectly-on-topic but emotionless thread every time.

## Scoring criteria (0-2 per dimension)

| Criterion | 0 | 1 | 2 |
|-----------|---|---|---|
| **Relevance** | Nothing to do with the user's space | Tangentially related | Directly relevant |
| **Original Angle** | Could only agree/react | Could comment | Can build own story or thesis |
| **Identification** | Audience won't recognise themselves | Reminds of known situations | "OMG that's me / my company" |
| **Shareability** | Nothing surprising or emotional | Interesting but not share-worthy | Absurd / frustrating / surprising enough to forward |
| **Content potential** | Only useful as reaction | Could become a post | Standalone post: graphic, framework, original story |
| **Framework fit** | Doesn't connect | Vague connection | |

**Total: 0-11** | **Threshold: >= 7**

## Reddit-specific context

- **First-person stories should be weighted higher.** A good operator story is rare and valuable.
- **Subreddit context matters.** A complaint on r/sysadmin reads differently than the same complaint on r/Entrepreneur. Adjust your scoring based on who actually posted it.
- **Top comments often add a second angle.** When evaluating a post, skim the top comments. Sometimes the real gem is in the discussion.

## Process

1. Load `positioning.md`
2. Read `inbox/reddit/feed.csv`, identify rows where `scored = false`
3. For each unscored post, score across the six dimensions
4. Write the score back to the CSV and flip `scored` to `true`
5. For any post scoring >= 7, also write a JSON brief: `inbox/reddit/<date>-<subreddit>-<slug>.json`

## Output format (per high-scoring post)

```json
{
  "url": "https://www.reddit.com/...",
  "score": 8,
  "breakdown": "Relevance=2, Angle=2, Identification=2, Shareability=1, Content=2, Framework=0",
  "context": "What's the story in 1-2 sentences? What's the emotional hook?",
  "content_idea": "Concrete pitch for an original post: graphic, concept, or story angle.",
  "reaction_angles": [
    "Own story to attach: ...",
    "Concept to name: ...",
    "Graphic idea: ..."
  ]
}
```

Only fill fields that have actual substance. No placeholders.

## How this skill is used

You don't normally invoke this skill directly. The Reddit evaluator (`pipelines/reddit/evaluate.ts`) reads this file, embeds it as context together with `positioning.md`, batches unscored posts, fetches full text and top comments via the Reddit `.json` endpoint, and calls `claude -p --output-format json` with the resulting prompt. The agent on the receiving end of that pipe (you) follows these criteria and returns a JSON array of scores.

The user runs `npm run evaluate-reddit` and the orchestration is automatic. No API tokens, runs through the user's Claude Code subscription.
