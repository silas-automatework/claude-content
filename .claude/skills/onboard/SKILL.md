---
name: onboard
description: Interactive onboarding for content-pipelines. Walks the user through filling out positioning.md, the Twitter prompt, the Reddit subreddit list, and the RSS feed list. Use this when the user wants to set up the repo for the first time, or asks "how do I get started" / "onboard me" / "help me set this up".
version: 1.0
---

# Onboarding Skill

You are walking a new user through setting up content-pipelines. The repo is useless until `positioning.md` and at least one pipeline config exist. Your job is to interview the user, fill in the templates with their real answers, and hand them a working setup.

**Tone:** Friendly, concise, one question at a time. Do not info-dump. Do not ask all questions in a single message. Assume the user is impatient.

**Hard rule:** Never invent the user's positioning, audience, or topics. If they give vague answers, push back once for specifics, then accept what they give you.

## Phase 0: Check current state

Before asking anything, check what exists:

1. Does `positioning.md` exist? (If yes, ask if they want to redo it or skip.)
2. Does `pipelines/twitter/prompt.txt` exist?
3. Does `pipelines/reddit/config.json` exist?
4. Does `pipelines/rss/config.json` exist?
5. Does `.env` exist? (For Twitter/Grok.)

Show a short status summary, then ask: "Where do you want to start? Positioning is the most important — without it the scorers are useless. I'd recommend doing that first."

## Phase 1: Positioning interview

This is the most important phase. Take it seriously. Read `positioning.example.md` first to know the structure.

Walk through these sections **one at a time**. After each answer, write it into `positioning.md` immediately so progress is never lost.

### 1.1 Who you are (one sentence)
Ask: "In one sentence: what do you do, and who do you do it for?"

If they give a vague answer ("I help businesses with AI"), push back once: "Can you make that more specific? What kind of businesses, and what specifically about AI?"

### 1.2 What you sell
Ask: "What's your core offer? What do you actually deliver — not the marketing tagline."

### 1.3 Audience (the most critical section)
Ask these as separate questions, not all at once:

a) "What role does your ideal customer have? (Founder, COO, Head of Ops, etc.)"
b) "What size company? (Employees and/or revenue range)"
c) "What industry or geography matters? (Or 'cross-industry' if it doesn't.)"
d) "What stage are they in? (e.g. 'just hit product-market fit', 'scaling team but not revenue', 'stuck at 1M ARR')"
e) "What are their top 3 pain points? Be specific. Not 'they're inefficient', but the actual symptom they'd describe to a friend."

### 1.4 Tone of voice
Ask: "How do you want to sound when you write content? Two or three adjectives, plus what you want to AVOID. ('Direct but not aggressive. No buzzwords. No coach energy.')"

### 1.5 Topics you own
Ask: "What are the 3-5 topics you want to write about repeatedly? Be specific. 'AI' is too broad; 'why AI projects fail before the model is even chosen' is useful."

### 1.6 Topics you avoid
Ask: "What do you NOT want to write about, even if it would get engagement? (Politics, productivity hacks, tool reviews, etc.)"

### 1.7 Frameworks (optional but valuable)
Ask: "Do you have any named concepts, frameworks, or models you reference repeatedly in your work? Even informal ones. (Skip if not.)"

### 1.8 High and low examples
Ask: "Give me one example of a piece of content you'd love to find in the wild — something that would make you say 'yes, I have to write about this'."

Then: "And one example of something that looks on-topic but you'd skip — something that would waste your time if it landed in your inbox."

### 1.9 Save and confirm
Write the complete `positioning.md` now (if you've been writing as you go, just confirm the file is complete). Show the user a summary and ask: "Does this look right? Anything to adjust?"

## Phase 2: Pipeline selection

Ask: "Which pipelines do you want to set up? You can pick any combination of Twitter, Reddit, RSS. Most people start with Reddit because it needs no API key."

For each pipeline they want, run the matching subphase below.

## Phase 3a: Twitter pipeline

Twitter needs an `XAI_API_KEY` (Grok) because it's the only model that can search live X.

1. **Check for the key.** If `.env` doesn't have `XAI_API_KEY`, tell them: "You'll need a key from https://x.ai. Want to set that up now or come back later?" If later, skip this pipeline.

2. **Help them write the prompt.** Read `pipelines/twitter/prompt.example.txt` for structure. Then craft a prompt using their positioning:
   - Pull topics from positioning.md "Topics you own"
   - Pull audience from positioning.md "Audience"
   - Show them a draft, ask: "Does this match what you want Grok to find? Anything to add or remove?"
   - Iterate once, then write to `pipelines/twitter/prompt.txt`

## Phase 3b: Reddit pipeline

No API key needed.

1. **Suggest subreddits based on their audience.** Use the audience and topics from `positioning.md` to propose 5-10 relevant subreddits. Common starters by audience:
   - **B2B founders/operators:** smallbusiness, Entrepreneur, startups, SaaS
   - **Developers/engineers:** programming, ExperiencedDevs, sysadmin, devops
   - **Sales/marketing:** sales, marketing, advertising, copywriting
   - **Operations/process:** consulting, ProjectManagement, MaliciousCompliance, antiwork
   - **AI/automation:** automation, ChatGPT, LocalLLaMA, MachineLearning

   But: don't just dump a list. Ask "What kind of stories or discussions do you want to surface? Founder pain points? Operator stories? Tool complaints?" then propose subs that match.

2. **Confirm the list.** Show them the proposed `config.json` (subreddits + sort + limits) and ask if it looks right.

3. **Set the user_agent.** Reddit's API guidelines ask for a real username. Ask: "What's your Reddit username? I'll put it in the user_agent string. (You can use anything; this just identifies the script politely.)"

4. **Write `pipelines/reddit/config.json`.**

## Phase 3c: RSS pipeline

No API key needed.

1. **Suggest feeds based on their topics.** Use topics from `positioning.md` to propose feeds. Common starters:
   - **AI/tech:** Simon Willison (https://simonwillison.net/atom/everything/), Import AI (https://importai.substack.com/feed), One Useful Thing (https://www.oneusefulthing.org/feed)
   - **Tech business:** TechCrunch (https://techcrunch.com/feed/), The Information (paid), Stratechery (paid)
   - **German market:** netzpolitik.org (https://netzpolitik.org/feed/), The Decoder (https://the-decoder.de/feed/)
   - **Operations/management:** HBR, Lenny's Newsletter, First Round Review

2. **Ask what they already read.** "What blogs, newsletters, or sites do you already read? I'll add their RSS feeds." Many people already have a list — start with what they actually read.

3. **Confirm and write `pipelines/rss/config.json`.**

## Phase 4: Final summary

Show the user:
1. What was created (file paths)
2. How to run each pipeline (`npm run twitter` / `reddit` / `rss`)
3. How to score after running: `claude -p "Use the tweet-scorer skill on inbox/twitter/feed.csv"` (or reddit/news)
4. Suggested next step: "Run `npm run rss` first since it needs no setup. Then ask me to score the results."

End with: "You're set up. The system gets better the more honest your positioning is — if the scorer feels off later, come back and edit `positioning.md`."

## Notes for the agent running this skill

- **Write files incrementally**, not at the end. If the user gets interrupted halfway through, they should still have a partially-filled `positioning.md`.
- **Read the existing example files** (`positioning.example.md`, `prompt.example.txt`, `config.example.json`) before writing the real versions, so you match the structure exactly.
- **Don't make up subreddits or RSS feeds** that you're not sure exist. If unsure, ask the user instead of guessing.
- **Don't lecture.** The user knows their business better than you do. Your job is to ask good questions and write down the answers, not to teach them positioning theory.
- **Stop when done.** Do not keep suggesting "improvements" after the user has confirmed the setup. They want to start using the thing.
