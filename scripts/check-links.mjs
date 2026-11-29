// Checks link syntax, links between pages, and duplicate URLs. Makes no network requests.
import { globSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// ponytail: regexes, not a Markdown parser. Links must fit on one line, with at most two levels of nested
// brackets or parentheses. If that gets in the way, parse with mdast instead.
const LABEL = /(?:\\.|\[(?:\[[^\[\]\n]*\]|[^\[\]\n])*\]|[^\[\]\\\n])*/.source;
const TARGET = /<[^<>\n]*>|(?:\\.|\((?:\\.|\((?:\\.|[^()\s\\])*\)|[^()\s\\])*\)|[^()\s\\])*/.source;
const TITLE = /(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'|\([^()\n]*\)))?/.source;
const LINK = new RegExp(`(!?)\\[(${LABEL})\\]\\([ \\t]*(${TARGET})${TITLE}[ \\t]*\\)`, 'g');
const FENCE =
  /^(?:[ \t>]|[-*+][ \t]|\d+[.)][ \t])*(`{3,}(?=[^`\n]*\n)|~{3,})[^\n]*\n[\s\S]*?(?:^[ \t>]*\1[`~]*[ \t]*\r?$|$(?![\s\S]))/gm;
const BARE_URL = /https?:\/\/[^\s<>"]+/gi;
// [A] (url, [A][url, (A)[url and [A(url
const TYPO = /\]\s+\(https?:|[\])]\[https?:|\[[^\[\]]*\(https?:/i;
const HOST = /^([a-z0-9_-]+\.)+[a-z0-9-]+$/;
const blank = (fill) => (match) => match.replace(/[^\r\n]/g, fill);

// Code and comments are blanked in place so line numbers stay right.
const visible = (text) =>
  text
    .replace(FENCE, blank(' '))
    .replace(/`[^`\n]+`/g, blank('x'))
    .replace(/<!--[\s\S]*?-->/g, blank(' '));

const routeOf = (path) => path.replace(/\.mdx?$/, '').replace(/(^|\/)index$/, '$1').replace(/([^/])$/, '$1/');
const isDraft = (text) =>
  /^draft:[ \t]*true[ \t]*(#.*)?$/im.test(text.match(/^﻿?---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '');
const isExternal = (href) =>
  /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(href) && URL.canParse(href) && HOST.test(new URL(href).hostname);

// Undo Markdown's own escaping: <...> around the URL, and backslashes before punctuation.
const hrefOf = (target) =>
  target.replace(/^<(.*)>$/, (_, url) => url.trim().replaceAll(' ', '%20')).replace(/\\([!-/:-@[-`{-~])/g, '$1');

function trimBareUrl(url) {
  for (;;) {
    const unbalanced = url.endsWith(')') && url.split(')').length > url.split('(').length;
    const trimmed = unbalanced ? url.slice(0, -1) : url.replace(/[.,;:!?'*_\]]+$/, '');
    if (trimmed === url) return url;
    url = trimmed;
  }
}

// Scheme, trailing slash, %-encoding and utm_* tracking don't make a URL a different resource.
function duplicateKey(href) {
  const url = new URL(href);
  let path = url.pathname;
  try {
    path = decodeURI(path);
  } catch {
    // A stray % isn't an encoding. Compare the path as written.
  }
  const query = new URLSearchParams([...url.searchParams].filter(([name]) => !name.startsWith('utm_')));
  return `${url.host}${path.replace(/\/+$/, '')}?${query}${url.hash}`;
}

export function checkLinks(pages) {
  const errors = [];
  const warnings = [];
  const seen = new Map(); // duplicateKey -> { href, places }
  const draftByRoute = new Map(pages.map(({ path, text }) => [routeOf(path), isDraft(text)]));

  for (const { path, text } of pages) {
    const route = routeOf(path);
    // Other characters get rewritten in the published address, so links would point somewhere else.
    if (!/^[a-z0-9-]+$/.test(path.replace(/\.mdx?$/, '').replaceAll('/', ''))) {
      errors.push(`${path}:1 file name may use only a-z, 0-9 and -`);
    }
    visible(text).split('\n').forEach((line, index) => {
      const where = `${path}:${index + 1}`;
      const fail = (reason) => errors.push(`${where} ${reason}`);
      const record = (href) => {
        const key = duplicateKey(href);
        if (!seen.has(key)) seen.set(key, { href, places: [] });
        seen.get(key).places.push(where);
      };

      for (const [raw, image, label, target] of line.matchAll(LINK)) {
        if (image) continue;
        const href = hrefOf(target);
        if (!label.trim()) fail(`empty link text: ${raw}`);

        if (isExternal(href)) {
          record(href);
        } else if (!href || /\s/.test(href) || /^[a-z][a-z0-9+.-]*:/i.test(href)) {
          fail(`malformed link: ${raw}`);
        } else if (!href.startsWith('#')) {
          const base = `http://x/${route}`;
          const relative = !href.startsWith('/') && URL.canParse(href, base);
          const targetRoute = relative ? new URL(href, base).pathname.slice(1) : null;
          if (!draftByRoute.has(targetRoute)) fail(`broken internal link: ${href}`);
          else if (draftByRoute.get(targetRoute) && !draftByRoute.get(route)) fail(`links to a draft page: ${href}`);
        }
      }

      const rest = line.replace(LINK, ' ');
      if (rest.includes('](')) fail(`malformed link, or one split across lines: ${line.trim()}`);
      else if (TYPO.test(rest)) fail(`mistyped link: ${line.trim()}`);
      for (const [bare] of rest.matchAll(BARE_URL)) if (isExternal(trimBareUrl(bare))) record(trimBareUrl(bare));
    });
  }

  for (const { href, places } of seen.values()) {
    if (places.length > 1) warnings.push(`duplicate URL: ${href}\n  ${places.join('\n  ')}`);
  }
  return { errors, warnings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const root = fileURLToPath(new URL('../src/content/docs/', import.meta.url));
  const pages = globSync('**/*.{md,mdx}', { cwd: root })
    .sort()
    .map((path) => ({ path: path.replaceAll('\\', '/'), text: readFileSync(join(root, path), 'utf8') }));
  const { errors, warnings } = checkLinks(pages);
  for (const warning of warnings) console.warn(`warning ${warning}`);
  for (const error of errors) console.error(`error ${error}`);
  console.log(`${pages.length} pages: ${errors.length} errors, ${warnings.length} warnings`);
  process.exitCode = errors.length ? 1 : 0;
}
