import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

test('requires file names that match their published address', () => {
  for (const path of ['genres/MOBAs.md', 'genres/My Page.md', 'genres/_under.md', 'genres/c#.md', 'Genres/a.md']) {
    const { errors } = checkLinks([page(path, '')]);
    assert.equal(errors.length, 1, path);
    assert.ok(errors[0].startsWith(`${path}:1 file name`), errors[0]);
  }
  assert.deepEqual(checkLinks([page('index.mdx', ''), page('404.md', ''), page('genres/rpgs-2.md', '')]).errors, []);
});

test('accepts other valid Markdown link forms', () => {
  for (const good of [
    '[F](https://x.com/a_(b_(c)))',
    '[F](https://x.com/a\\(b)',
    '[F](<https://x.com/a b>)',
    '[F](<https://x.com/a>)',
    '[F](https://x.com/a "foo :) bar")',
    '[F](https://x.com/a (title))',
    '[a [b [c]]](https://x.com/a)',
    'HTTPS [F](HTTPS://X.com/a)',
  ]) assert.deepEqual(errorsFor(good), [], good);
});

test('reports quotes inside a title, and links split across lines', () => {
  assert.match(errorsFor('[A](https://x.com/a "The "Best" Talk")')[0], /^a\.md:4 malformed link/);
  assert.match(errorsFor('* [A long\n  title](https://x.com/a)')[0], /^a\.md:5 malformed link.*split across lines/);
  assert.match(errorsFor('[A](\\\\)')[0], /^a\.md:4 (malformed|broken)/);
});

test('recognizes every way of marking a draft', () => {
  const target = (frontmatter) => ({ path: 'systems/b.md', text: frontmatter });
  for (const frontmatter of [
    '---\ntitle: T\ndraft: true # not ready\n---\n',
    '---\ntitle: T\ndraft: True\n---\n',
    '﻿---\ntitle: T\ndraft: true\n---\n',
    '---\r\ntitle: T\r\ndraft: true\r\n---\r\n',
  ]) assert.equal(checkLinks([page('systems/a.md', '[B](../b/)'), target(frontmatter)]).errors.length, 1, JSON.stringify(frontmatter));
});

test('ignores utm parameters whatever else is in the query', () => {
  for (const query of ['ids=1,2', 'path=/b/c', 'a=x%20y', 'foo']) {
    const { warnings } = checkLinks([page('a.md', `[A](https://x.com/p?${query})\n[B](https://x.com/p?${query}&utm_source=z)`)]);
    assert.equal(warnings.length, 1, query);
  }
});

test('keeps checking after unusual code blocks', () => {
  for (const before of [
    '* ```\n  code\n  ```',
    '```\ncode\n`````',
    '```code``` is inline ```',
    'use `<!--` here and',
  ]) assert.equal(errorsFor(`${before}\n\n[A](htp://x.com)\n\nthen \`-->\` ends`).length, 1, before);
});

test('counts bare URLs and autolinks as duplicates', () => {
  const { errors, warnings } = checkLinks([
    page('unsorted.md', '* https://x.com/a\n* <https://x.com/a>\n* see https://x.com/a.\n* https://en.wikipedia.org/wiki/Flow_(psychology)'),
    page('systems/a.md', '[A](https://x.com/a)\n[https://y.com/b](https://y.com/b)\n[F](https://en.wikipedia.org/wiki/Flow_(psychology))'),
  ]);
  assert.deepEqual(errors, []);
  assert.equal(warnings.length, 2);
  for (const where of ['unsorted.md:4', 'unsorted.md:5', 'unsorted.md:6', 'systems/a.md:4']) assert.ok(warnings[0].includes(where), where);
});

test('reports other common link typos', () => {
  for (const bad of ['[A] (https://x.com/a)', '[A(https://x.com/a)', '(A)[https://x.com/a]', '[A][https://x.com/a]']) {
    const errors = errorsFor(bad);
    assert.equal(errors.length, 1, bad);
    assert.match(errors[0], /^a\.md:4 mistyped link/, bad);
  }
  assert.deepEqual(errorsFor('* [A](https://x.com/a) (2019) and (see https://x.com/b)'), []);
});

test('rejects hosts and ports that cannot exist', () => {
  for (const bad of ['https://www,youtube.com/watch', 'https://x..com/a', 'https://x.com:99999/a']) {
    assert.match(errorsFor(`[A](${bad})`)[0] ?? '', /^a\.md:4 malformed link/, bad);
  }
  for (const good of ['https://1.2.3.4/a', 'https://bücher.example/a', 'https://a_b.example.com/', 'https://x.com:8080/a']) {
    assert.deepEqual(errorsFor(`[A](${good})`), [], good);
  }
});

test('treats encoded and plain parentheses as one URL', () => {
  const { warnings } = checkLinks([page('a.md', '[A](https://x.com/F_%28p%29)\n[B](https://x.com/F_(p))')]);
  assert.equal(warnings.length, 1);
  assert.deepEqual(errorsFor('[A](https://x.com/100%-fun)'), []); // a stray % must not crash the check
});

test('keeps different sites and different sections apart', () => {
  const { warnings } = checkLinks([
    page('a.md', '[A](https://x.com/a)\n[B](https://y.com/a)\n[C](https://x.com/b#one)\n[D](https://x.com/b#two)'),
  ]);
  assert.deepEqual(warnings, []);
});

test('skips images, tilde fences, and Windows line endings', () => {
  assert.deepEqual(errorsFor('![](./picture.png)'), []);
  assert.deepEqual(errorsFor('~~~\n[A]()\n~~~'), []);
  assert.deepEqual(errorsFor('text\r\n[A](htp://x.com)\r\n'), ['a.md:5 malformed link: [A](htp://x.com)']);
});

test('the command fails on errors, also when run through a symlink', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'check-links-'));
  t.after(() => rmSync(dir, { recursive: true }));
  mkdirSync(join(dir, 'scripts'));
  mkdirSync(join(dir, 'src/content/docs'), { recursive: true });
  cpSync(new URL('../scripts/check-links.mjs', import.meta.url), join(dir, 'scripts/check-links.mjs'));
  symlinkSync(join(dir, 'scripts/check-links.mjs'), join(dir, 'link.mjs'));
  const bad = join(dir, 'src/content/docs/a.md');
  for (const script of ['scripts/check-links.mjs', 'link.mjs']) {
    writeFileSync(bad, '[A](htp://x.com)');
    const failed = spawnSync(process.execPath, [join(dir, script)], { encoding: 'utf8' });
    assert.equal(failed.status, 1, script);
    assert.match(failed.stderr, /^error a\.md:1 malformed link/, script);
    writeFileSync(bad, '[A](https://x.com)');
    assert.equal(spawnSync(process.execPath, [join(dir, script)]).status, 0, script);
  }
});
