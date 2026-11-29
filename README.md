# Game Design Reference

Links and notes on game design, sorted by topic and published as a searchable static site. It covers
design itself, not programming, engines, or art and audio production.

## Add a link

Open the most specific page in `src/content/docs/` and paste the link under the right heading:

```md
* [Title](https://example.com/page) - Author, year
    * What it covers, or why it's worth your time
```

Keep each link on one line. If a URL contains spaces or odd brackets, wrap it: `[Title](<url>)`.

Each link lives on one page. Other pages point to that page under **See Also**. If you don't know where
a link goes yet, put it in `src/content/docs/unsorted.md`. That page isn't in the sidebar. While developing, open
it at `/GameDesign-Reference/unsorted/`.

When a page covers several subtopics, give each one a `##` heading and use `###` for the resource types
under it.

## Link between pages

Use relative links, with the trailing slash:

- same section: `[Core Loops](../core-loops/)`
- another section: `[Game Economies](../../economy/game-economies/)`

Links starting with `/` or ending in `.md` break on the published site.

## Publish a draft

Planned pages start as drafts. They show up while developing and stay out of the published site. To
publish one:

1. Delete the headings that are still empty.
2. Add a one-sentence `description:` below the title.
3. Delete the `draft: true` line.

Drafts are hidden from the site, but anyone can read them in a public repository.

## Add a page or a section

- **Page:** create `src/content/docs/<section>/<page-name>.md`, starting with the block below. The sidebar
  picks it up. Use only lowercase letters, numbers and hyphens in file and folder names, or links to the
  page break.

  ```md
  ---
  title: Page Name
  description: One sentence on what this page covers.
  ---
  ```

- **Section:** create the folder and add one line to `src/sections.mjs`.

## Preview

Needs Node 22.23.4 or newer. Run `npm ci` once.

| Command | What it does |
|---|---|
| `npm run dev` | Live preview, including drafts. Search doesn't work here. |
| `npm run build && npm run preview` | The published site, with search |
| `npm run check` | Checks links |
| `npm test` | Tests the link check |

`npm run check` fails on malformed links, links with no text, links to missing pages, links from a published
page to a draft, and file names with other characters. Drafts may link to drafts. It warns about a URL that
appears more than once. It doesn't open links, so it can't spot dead ones.

## Deploy

Pushes to `main` are checked, built and deployed to GitHub Pages. Turn it on once under **Settings >
Pages > Source: GitHub Actions**. Pull requests are checked and built but not deployed.

For a custom domain, set `site` and remove `base` in `astro.config.mjs`.
