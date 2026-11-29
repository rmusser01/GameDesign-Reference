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
