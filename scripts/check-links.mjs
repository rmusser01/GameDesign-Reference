// Checks link syntax, links between pages, and duplicate URLs. Makes no network requests.
import { globSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const LINK = /(!?)\[((?:\\.|\[[^\]\n]*\]|[^\[\]\\\n])*)\]\(((?:\([^()\n]*\)|[^()\n])*)\)/g;
const FENCE = /^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^[ \t]*\1[ \t]*\r?$|$(?![\s\S]))/gm;
const blank = (fill) => (match) => match.replace(/[^\r\n]/g, fill);

// Code and comments are blanked in place so line numbers stay right.
const visible = (text) =>
  text
    .replace(FENCE, blank(' '))
    .replace(/<!--[\s\S]*?-->/g, blank(' '))
    .replace(/`[^`\n]+`/g, blank('x'));

const routeOf = (path) => path.replace(/\.mdx?$/, '').replace(/(^|\/)index$/, '$1').replace(/([^/])$/, '$1/');
const isDraft = (text) => /^draft:\s*true\s*$/m.test(text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '');

// Scheme, trailing slash and utm_* tracking don't make a URL a different resource.
function duplicateKey(href) {
  const url = new URL(href);
  for (const name of [...url.searchParams.keys()]) if (name.startsWith('utm_')) url.searchParams.delete(name);
  return url.host + url.pathname.replace(/\/+$/, '') + url.search + url.hash;
}

export function checkLinks(pages) {
  const errors = [];
  const warnings = [];
  const seen = new Map(); // duplicateKey -> { href, places }
  const draftByRoute = new Map(pages.map(({ path, text }) => [routeOf(path), isDraft(text)]));

  for (const { path, text } of pages) {
    const route = routeOf(path);
    visible(text).split(/\r?\n/).forEach((line, index) => {
      const where = `${path}:${index + 1}`;
      const fail = (reason) => errors.push(`${where} ${reason}`);

      for (const [raw, image, label, target] of line.matchAll(LINK)) {
        if (image) continue;
        const href = target.trim().replace(/\s+(".*"|'.*')$/, '');
        if (!label.trim()) fail(`empty link text: ${raw}`);

        if (/^https?:\/\/[^\s/]+\.[^\s]+$/.test(href) && URL.canParse(href)) {
          const key = duplicateKey(href);
          if (!seen.has(key)) seen.set(key, { href, places: [] });
          seen.get(key).places.push(where);
        } else if (!href || /\s/.test(href) || /^[a-z][a-z0-9+.-]*:/i.test(href)) {
          fail(`malformed link: ${raw}`);
        } else if (!href.startsWith('#')) {
          const targetRoute = href.startsWith('/') ? null : new URL(href, `http://x/${route}`).pathname.slice(1);
          if (!draftByRoute.has(targetRoute)) fail(`broken internal link: ${href}`);
          else if (draftByRoute.get(targetRoute) && !draftByRoute.get(route)) fail(`links to a draft page: ${href}`);
        }
      }

      if (line.replace(LINK, '').includes('](')) fail(`malformed link: ${line.trim()}`);
    });
  }

  for (const { href, places } of seen.values()) {
    if (places.length > 1) warnings.push(`duplicate URL: ${href}\n  ${places.join('\n  ')}`);
  }
  return { errors, warnings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = new URL('../src/content/docs/', import.meta.url);
  const pages = globSync('**/*.{md,mdx}', { cwd: root })
    .sort()
    .map((path) => ({ path: path.replaceAll('\\', '/'), text: readFileSync(new URL(path, root), 'utf8') }));
  const { errors, warnings } = checkLinks(pages);
  for (const warning of warnings) console.warn(`warning ${warning}`);
  for (const error of errors) console.error(`error ${error}`);
  console.log(`${pages.length} pages: ${errors.length} errors, ${warnings.length} warnings`);
  process.exitCode = errors.length ? 1 : 0;
}
