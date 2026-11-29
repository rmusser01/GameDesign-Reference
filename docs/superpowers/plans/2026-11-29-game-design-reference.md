# Game Design Reference Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a static, searchable game design link reference with a full set of draft topic pages, ready to be filled and published.

**Architecture:** A Starlight site whose sidebar and home page are both generated from one list of sections. Content is plain Markdown in `src/content/docs/<section>/`. A dependency-free Node script checks links before each build, and GitHub Actions builds and deploys.

**Tech Stack:** Node 24, Astro 7.4.13, Starlight 0.43.2, `node:test`, GitHub Actions and Pages.

**Spec:** `docs/superpowers/specs/2026-11-29-game-design-reference-design.md`

## Global Constraints

- Exact versions: `astro` 7.4.13, `@astrojs/starlight` 0.43.2. Commit `package-lock.json`. No other dependencies.
- Node: `engines.node` is `>=22.23.4` (Astro's floor), `.nvmrc` is `24`.
- Site title: `Game Design Reference`. License: MIT, holder "Game Design Reference contributors".
- No invented links. Draft pages contain headings only.
- No GitHub repo is created and nothing is pushed.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Set `ASTRO_TELEMETRY_DISABLED=1` when running Astro locally.
- Two build warnings are normal: the `i18n` collection is empty, and `Entry docs → 404 was not found`.

## Review Focus

Each line has a test in Task 2.

1. URLs containing parentheses, such as Wikipedia's `Flow_(psychology)`: accepted whole, not cut at the first `)`.
2. A See Also link from a published page to a missing or draft page: fails, because readers would get a 404.
3. Page links written as `/systems/x/` or `../x.md`: fail, because they break under the `/<repo>/` prefix.
4. The same URL with a different scheme, trailing slash or `utm_*` parameters: reported as one duplicate. `?v=1` and `?v=2` stay distinct.
5. A hand-typed link with no closing `)`: reported, not silently skipped. Links inside code or HTML comments are ignored.

## Files

| File | Responsibility |
|---|---|
| `src/sections.mjs` | The ordered section list, the only place a section is declared |
| `astro.config.mjs` | Site URL and prefix, sidebar built from `sections` |
| `src/content.config.ts` | Standard Starlight docs collection |
| `src/components/SectionList.astro` | Home page list of published pages by section |
| `src/styles/custom.css` | Hides empty sidebar groups |
| `src/content/docs/` | `index.mdx`, `unsorted.md`, `<section>/<page>.md` |
| `scripts/check-links.mjs`, `tests/check-links.test.mjs` | Link check and its test |
| `.github/workflows/deploy.yml` | Check, build, deploy |
| `README.md`, `LICENSE`, `.gitignore`, `.nvmrc`, `package.json` | Project files |

---

### Task 1: Site shell

**Files:** Create `package.json`, `package-lock.json`, `.nvmrc`, `.gitignore`, `LICENSE`, `astro.config.mjs`, `src/content.config.ts`, `src/sections.mjs`, `src/components/SectionList.astro`, `src/styles/custom.css`, `src/content/docs/index.mdx`

**Interfaces:**
- Produces: `sections: {dir: string, label: string}[]` from `src/sections.mjs`; npm scripts `dev`, `build`, `preview`.

- [ ] **Step 1: Create the repo.** `git init -b main`, commit `docs/` as `docs: add design and plan`, then `git switch -c build-site`. `.gitignore` holds `node_modules/`, `dist/`, `.astro/`, `.DS_Store`.

- [ ] **Step 2: Create `package.json`** (`private`, `type: module`, engines as above, scripts `dev`/`build`/`preview` mapped to the `astro` commands), then run `npm i --save-exact astro@7.4.13 @astrojs/starlight@0.43.2`.

- [ ] **Step 3: Create `src/sections.mjs`** with these entries in this order: `foundations` Foundations; `systems` Systems & Mechanics; `player-psychology` Player Psychology; `level-design` Level & World Design; `narrative` Narrative; `economy` Economy & Monetization; `ux` UX & Accessibility; `multiplayer` Multiplayer & Social; `genres` Genres; `process` Process; `case-studies` Case Studies; `resources` Resources.

- [ ] **Step 4: Create the config files.** `src/content.config.ts` is Starlight's standard `docsLoader()`/`docsSchema()` collection. In `astro.config.mjs`:

```js
// CI supplies owner/repo, so the URL follows the repo. With a custom domain, set site and delete base.
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? 'example/GD-Wiki').split('/');
// defineConfig: site `https://${owner}.github.io`, base `/${repo}`, trailingSlash 'always'
// starlight: title, customCss ['./src/styles/custom.css'],
sidebar: sections.map(({ dir, label }) => ({ label, collapsed: true, items: [{ autogenerate: { directory: dir } }] })),
```

- [ ] **Step 5: Create `src/styles/custom.css`**

```css
/* A section whose pages are all drafts renders as an empty group in the published sidebar. */
.sidebar-content li:has(> details > ul:not(:has(li))) { display: none; }
```

- [ ] **Step 6: Create the home page.** `index.mdx` (title `Game Design Reference`) has one paragraph saying what the site is, then `<SectionList />`. `SectionList.astro` loads `getCollection('docs', (p) => import.meta.env.DEV || !p.data.draft)`, groups by `p.id.startsWith(dir + '/')`, drops empty groups, sorts by title, and renders an `<h2>` and `<ul>` per group. Links are `./${p.id}/`. With no groups it renders `<p>No pages published yet.</p>`.

- [ ] **Step 7: Verify.** Run `npm run build`. Expected: completes, and `dist/index.html` contains "No pages published yet."

- [ ] **Step 8: Commit** as `feat: add Starlight site shell`.

---

### Task 2: Link check

**Files:** Create `scripts/check-links.mjs`, `tests/check-links.test.mjs`; modify `package.json` (scripts `check`: `node scripts/check-links.mjs`, `test`: `node --test "tests/*.test.mjs"`)

**Interfaces:**
- Produces: `checkLinks(pages: {path: string, text: string}[]): {errors: string[], warnings: string[]}`. `path` is relative to `src/content/docs` with forward slashes. Every message starts with `<path>:<line> `, except that a duplicate is one warning, `duplicate URL: <url>`, followed by one indented `<path>:<line>` per occurrence.

- [ ] **Step 1: Write the failing test**

```js
import assert from 'node:assert/strict';
import test from 'node:test';
import { checkLinks } from '../scripts/check-links.mjs';

// Body starts on line 4, or line 5 for a draft.
const page = (path, body, draft = false) =>
  ({ path, text: `---\ntitle: T\n${draft ? 'draft: true\n' : ''}---\n${body}` });
const errorsFor = (body) => checkLinks([page('a.md', body)]).errors;

test('accepts entries, including parentheses and brackets', () => {
  const body = '* [Flow](https://en.wikipedia.org/wiki/Flow_(psychology)) - x\n* [A [2019] talk](https://x.com/a "title")';
  assert.deepEqual(checkLinks([page('a.md', body)]), { errors: [], warnings: [] });
});

test('rejects malformed links', () => {
  for (const bad of ['[A](htp://x.com)', '[A](http:/x.com)', '[A](https://x .com/a)', '[A](https://x.com', '[A]()']) {
    const errors = errorsFor(bad);
    assert.equal(errors.length, 1, bad);
    assert.match(errors[0], /^a\.md:4 malformed link/, bad);
  }
});

test('rejects empty link text', () => assert.match(errorsFor('[](https://x.com)')[0], /^a\.md:4 empty link text/));

test('groups duplicates across equivalent URLs', () => {
  const { warnings } = checkLinks([
    page('a.md', '[A](https://x.com/a)\n[B](https://y.com/w?v=1)\n[C](https://y.com/w?v=2)'),
    page('b.md', '[A](http://x.com/a/)\n\n[A](https://x.com/a?utm_source=z)'),
  ]);
  assert.equal(warnings.length, 1);
  for (const where of ['a.md:4', 'b.md:4', 'b.md:6']) assert.ok(warnings[0].includes(where), where);
});

test('ignores code and comments but keeps line numbers', () => {
  assert.deepEqual(errorsFor('`[A]()`\n```\n[A]()\n```\n<!-- [A]()\n[A]() -->\n[A]()').map((e) => e.split(' ')[0]), ['a.md:10']);
});

test('checks links between pages', () => {
  const links = (href, fromDraft = false, targetDraft = false) =>
    checkLinks([page('systems/a.md', `[B](${href})`, fromDraft), page('systems/b.md', '', targetDraft)]).errors.length;
  assert.equal(links('../b/'), 0);
  assert.equal(links('../b/#x'), 0);
  assert.equal(links('#x'), 0);
  assert.equal(links('../missing/'), 1);
  assert.equal(links('/systems/b/'), 1);
  assert.equal(links('../b.md'), 1);
  assert.equal(links('../b/', false, true), 1); // published to draft
  assert.equal(links('../b/', true, true), 0); // draft to draft
  assert.deepEqual(checkLinks([page('index.mdx', '[A](./systems/a/)'), page('systems/a.md', '')]).errors, []);
});
```

- [ ] **Step 2: Run it.** `npm test`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement.** Blank out fenced code, inline code and HTML comments while keeping newlines. Match links with one level of nested brackets and parentheses, and skip images:

```js
const LINK = /(!?)\[((?:\\.|\[[^\]\n]*\]|[^\[\]\\\n])*)\]\(((?:\([^()\n]*\)|[^()\n])*)\)/g;
```

After removing matches from a line, a remaining `](` is a malformed link. Strip a trailing quoted title from the target. External URLs must match `^https?:\/\/[^\s/]+\.[^\s]+$` and pass `URL.canParse`; any other scheme is malformed. A target that isn't external and doesn't start with `#` is resolved with `new URL(href, 'http://x/' + route)`, where `index` maps to its folder and `systems/a.md` to `systems/a/`. It must match a known route exactly, and one starting with `/` is an error. The CLI part runs only when the file is executed directly: it reads `.md` and `.mdx` files under `src/content/docs`, prints warnings then errors, and exits 1 if there are errors.

- [ ] **Step 4: Run it.** `npm test` passes all 6 tests. `npm run check` exits 0.

- [ ] **Step 5: Commit** as `feat: add link check`.

---

### Task 3: Draft topic pages

**Files:** Create 77 pages under `src/content/docs/<section>/`, and `src/content/docs/unsorted.md`

**Interfaces:**
- Consumes: `sections` directory names (Task 1), `npm run check` (Task 2).

- [ ] **Step 1: Generate the pages** from the spec's Topics table with a throwaway script kept outside the repo. Filename: lowercase title, `&` to `and`, spaces to `-` (`Flow & Engagement` becomes `flow-and-engagement.md`). Each file is exactly:

```
---
title: <title from the spec>
draft: true
---

## Articles

## Talks & Videos

## Books & Papers

## Tools & Examples

## See Also
```

`unsorted.md` has title `Unsorted`, `draft: true`, and the line `Links waiting to be filed. Move each one to its most specific page.`

- [ ] **Step 2: Verify counts.** `find src/content/docs -name '*.md' | wc -l` prints 78. Per folder: foundations 6, systems 9, player-psychology 6, level-design 7, narrative 6, economy 5, ux 5, multiplayer 5, genres 12, process 5, case-studies 2, resources 9.

- [ ] **Step 3: Verify drafts stay out.** `npm run check && npm run build`, then `find dist -name '*.html'` lists only `dist/404.html` and `dist/index.html`.

- [ ] **Step 4: Verify drafts show in development.** With `npm run dev`, `/GD-Wiki/systems/feedback-loops/` loads and the sidebar shows all 12 sections.

- [ ] **Step 5: Commit** as `feat: add draft topic pages`.

---

### Task 4: Deploy workflow, README, acceptance

**Files:** Create `.github/workflows/deploy.yml`, `README.md`

- [ ] **Step 1: Create the workflow.** Triggers: push to `main`, pull requests, manual. Job `build` (`contents: read`): `actions/checkout@v7`, `actions/setup-node@v7` (`node-version-file: .nvmrc`, npm cache), `npm ci`, `npm test`, `npm run check`, `npm run build`, `actions/upload-pages-artifact@v5` with path `dist`. Job `deploy` needs `build`, skips pull requests, has `pages: write` and `id-token: write`, uses environment `github-pages` and `actions/deploy-pages@v5`. Concurrency group `pages`.

- [ ] **Step 2: Write `README.md`**, short, covering: what the site is; the entry format from the spec; adding a link; adding a page (no config edit); adding a section (one line in `src/sections.mjs`); publishing a draft (delete empty headings, add a `description`, delete `draft: true`); links between pages (`../page/` within a section, `../../section/page/` across); what the check fails and warns on; previewing (`npm run dev`, and `npm run build && npm run preview` for search, which doesn't exist in dev); enabling Pages once (Settings, Pages, Source: GitHub Actions); drafts being visible in a public repo.

- [ ] **Step 3: Acceptance on a production build.** Temporarily delete `draft: true` from `systems/feedback-loops.md`, add `## Zanzibar Loops` with a line of text, then run `npm run check && npm run build && npm run preview`. In a browser at `/GD-Wiki/`:
  - Home lists only Systems & Mechanics > Feedback Loops, and that link works.
  - The sidebar shows only Systems & Mechanics, with no empty groups.
  - Searching `Zanzibar` gives a result that opens `/GD-Wiki/systems/feedback-loops/#zanzibar-loops`.
  - Searching `Core Loops` does not return the draft page.

- [ ] **Step 4: Restore and recheck.** `git checkout -- src/content/docs/systems/feedback-loops.md`, then `npm ci && npm test && npm run check && npm run build` all succeed from the lockfile.

- [ ] **Step 5: Commit** as `ci: add deploy workflow and README`.
