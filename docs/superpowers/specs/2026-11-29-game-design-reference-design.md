# Game Design Reference: design

Status: awaiting approval. Items marked **(call)** are Claude's proposals, not things you asked for.

## Intent

A public static site that collects game design links and notes, sorted by topic, easy to browse and search. It does for game design what Infosec_Reference does for security. Design only, not software development. You use it to collate your research and share it with others.

## Goals

- Adding a link means pasting one or two Markdown lines.
- A reader gets from a search or the sidebar to the right *section* of a page, not only the right page.
- Pages hold your own writing alongside the links.

## Non-goals

- Programming, engine, art-production or audio-production resources.
- In-browser editing, accounts, comments.
- One page per source, or structured metadata and filters (type, year, author).
- Dead-link monitoring, link archiving, an alphabetical subject index. Infosec_Reference has tooling for these. Add them if the size calls for it.

## Anti-goals

- A published site full of stub pages.
- Thousand-line pages that have to be split later.
- Custom navigation code to maintain.
- Links nobody has opened. Nothing invented goes in.

## Constraints

- Static hosting on GitHub Pages, from a public repo. Anything pushed is public, including draft pages.
- Starlight is pre-1.0: pin exact versions and commit the lockfile.
- Starlight's search index exists only in a production build. Test search with build + preview, not the dev server.
- If the site is served from `/<repo>/`, Astro does not add that prefix to links written in Markdown. Links between pages have to work under it.

## Approaches

| | What it gives | Trade-off |
|---|---|---|
| **A. Starlight (picked)** | Prebuilt pages, section-level search, automatic page contents and anchors, dark mode | Build step; pre-1.0 |
| B. Docsify, as in Infosec_Reference | Familiar, no build | Browser downloads every page to search; needs your custom navigation code ported |

Dropped: Quartz (search returns pages, not sections), Material for MkDocs (end of life May 2027), Zensical (0.1.x). You picked A because it was recommended for section-level search and low upkeep.

## Decided

- Infosec_Reference-style topic pages: nested headings, link bullets, optional indented note.
- Starlight, plain Markdown, GitHub Actions deploy to GitHub Pages, public repo, contributions by pull request.
- Topics split into folders of smaller pages.
- One script flagging duplicate and malformed links.
- Topic structure first. Researched, verified starter links are a separate second step.

## Page format

```
---
title: Feedback Loops
description: One sentence on what this page covers.
draft: true
---

Short synthesis in your own words (optional).

## Articles
* [Title](url) - Author, year
    * What it covers, or why it's worth your time

## Talks & Videos
## Books & Papers
## Tools & Examples
## See Also
```

- Subtopics get their own `##` heading, with resource types under them as `###`.
- Empty headings are deleted before a page is published.
- An entry lives on its most specific page. Other pages point to that page under See Also.
- **(call)** Planned pages start with `draft: true`. Starlight shows drafts while developing and leaves them out of the published build, so no stubs go live. Deleting that line publishes the page.
- **(call)** `unsorted.md` is the inbox for links you haven't filed.

## Topics (call: edit freely)

| Section | Pages |
|---|---|
| `foundations/` | Theory & Definitions, Frameworks & Models, Design Principles, History, Criticism & Analysis, Glossary |
| `systems/` | Core Loops, Feedback Loops, Emergence, Progression, Balance, Randomness & Probability, Difficulty, Combat, Resource Systems |
| `player-psychology/` | Motivation & Player Types, Flow & Engagement, Learning & Tutorials, Rewards, Emotion, Decision-Making |
| `level-design/` | Spatial Design, Pacing, Guidance & Wayfinding, Encounters, Puzzles, Open Worlds, Procedural Generation |
| `narrative/` | Interactive Storytelling, Branching & Choice, Dialogue, Worldbuilding, Characters, Environmental Storytelling |
| `economy/` | Game Economies, Sinks & Faucets, Monetization, Live Operations, Ethics & Dark Patterns |
| `ux/` | Interface & HUD, Controls & Input, Game Feel, Onboarding, Accessibility |
| `multiplayer/` | Competition, Cooperation, Matchmaking, Metagames, Social Systems & Communities |
| `genres/` | Action & Platformers, Shooters, RPGs, Strategy, Simulation & Management, Roguelikes, Puzzle, Horror & Survival, Fighting, Card & Deckbuilding, MMOs, Tabletop |
| `process/` | Ideation, Prototyping, Playtesting, Documentation & Pitching, Analytics & User Research |
| `case-studies/` | Game Breakdowns, Postmortems |
| `resources/` | Books, Talks & Conferences, Academic Research, Courses, Blogs & Newsletters, Channels & Podcasts, Communities, Design Tools, Career |

`resources/` is for general items that don't belong to one topic. Procedural generation and game feel are covered from the design side only.

Correction to what I said earlier: pages appear in the sidebar automatically, but each *section* needs one line in the config to get a readable label.

## Link check (call)

`scripts/check-links.mjs`, Node standard library only, with one small test:

- **Fails** on a malformed URL or a link with empty text.
- **Warns** on the same URL appearing more than once, listing every file and line. A warning because some repeats are deliberate.

It makes no network requests. CI runs it before the build.

## Left to the builder

- Exact versions, config layout, styling within Starlight's defaults.
- Home page: a one-paragraph introduction and a list of the sections that have published pages.
- How links between pages handle the `/<repo>/` prefix, checked against a production build.
- Checking that a section containing only drafts doesn't leave an empty sidebar group, and hiding it if it does.

## Other calls to check

- Site title "Game Design Reference", repo name `GameDesign-Reference`.
- MIT license, matching Infosec_Reference.
- Nothing is pushed and no GitHub repo is created until you say so. First public deploy comes after the starter links.

## Done when

- A production build succeeds and the link check passes on the committed content.
- Searching for a heading on a published page lands on that section.
- Adding a page to an existing section needs no config edit.
- Draft pages are absent from the production build, sidebar and search.
- A README explains how to add a link, add a page, publish a draft and preview the site.
