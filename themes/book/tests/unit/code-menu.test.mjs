/**
 * The Code menu's data (app/codeMenu.ts): the `code` part's links, their
 * descriptions and icons, and the row for the website's source. The mdast is
 * in the shape mystmd 1.15.0 gives a site part (`config.parts.code.mdast`):
 * a root, a block, then the list. Requires Node 22.18+ or 23.6+ (type
 * stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { codeLinks, linkIcon, sourceDescription, sourceLink } from '../../app/codeMenu.ts';

const text = (value) => ({ type: 'text', value });
const code = (value) => ({ type: 'inlineCode', value });
const link = (url, ...children) => ({ type: 'link', url, urlSource: url, children });
const item = (...children) => ({ type: 'listItem', spread: true, children: [{ type: 'paragraph', children }] });
const list = (...children) => ({ type: 'list', ordered: false, spread: false, children });
/** A part as mystmd gives it: the content in a block. */
const part = (...children) => ({ type: 'root', children: [{ type: 'block', data: { part: 'code' }, children }] });

const NOTEBOOKS = 'https://github.com/QuantEcon/book-networks.companion/tree/main/ipynb';
const PACKAGE = 'https://pypi.org/project/quantecon-book-networks/';

test('a link with a description: the link text, its URL, and the text after the colon', () => {
  const links = codeLinks(
    part(list(item(link(NOTEBOOKS, text('Jupyter notebooks')), text(': The book’s code, on GitHub')))),
  );
  assert.deepEqual(links, [
    {
      title: 'Jupyter notebooks',
      url: NOTEBOOKS,
      description: [{ value: 'The book’s code, on GitHub' }],
      icon: 'notebook',
    },
  ]);
});

test('the separator may be a dash, and spaces and line breaks collapse', () => {
  for (const sep of [' - ', ' -- ', ' — ', ' – ', ':', '  :  ']) {
    const [row] = codeLinks(part(list(item(link(NOTEBOOKS, text('Notebooks')), text(`${sep}On\n  GitHub  `)))));
    assert.deepEqual(row.description, [{ value: 'On GitHub' }], JSON.stringify(sep));
  }
});

test('a link without a description has none', () => {
  const links = codeLinks(
    part(list(item(link(PACKAGE, text('Python package'))), item(link(PACKAGE, text('Again')), text(' : ')))),
  );
  assert.equal(links.length, 2);
  for (const row of links) assert.deepEqual(row.description, []);
  assert.equal(links[0].title, 'Python package');
  assert.equal(links[0].icon, 'package');
});

test('inline code in the description stays code; other markup is its text', () => {
  const [row] = codeLinks(
    part(
      list(
        item(
          link(PACKAGE, text('Python package')),
          text(': '),
          code('quantecon-book-networks'),
          text(', '),
          { type: 'emphasis', children: [text('on')] },
          text(' PyPI'),
        ),
      ),
    ),
  );
  assert.deepEqual(row.description, [{ value: 'quantecon-book-networks', code: true }, { value: ', on PyPI' }]);
  // A description that is only code.
  const [only] = codeLinks(part(list(item(link(PACKAGE, text('Python package')), text(': '), code('pip install x')))));
  assert.deepEqual(only.description, [{ value: 'pip install x', code: true }]);
});

test('an item that is not a link is skipped, and so is one that does not start with a link', () => {
  const links = codeLinks(
    part(
      list(
        item(text('Not a link')),
        item(text('See '), link(PACKAGE, text('the package'))),
        item(link(PACKAGE, text('Python package'))),
        // Only http(s) links: a link to a page of the book or another scheme is skipped.
        item(link('/ch-one', text('A page'))),
        item(link('mailto:someone@example.org', text('Mail'))),
        item(link('javascript:alert(1)', text('Script'))),
        { type: 'listItem', children: [] },
      ),
    ),
  );
  assert.deepEqual(
    links.map((l) => l.title),
    ['Python package'],
  );
  // Leading spaces before the link do not count against it.
  assert.equal(codeLinks(part(list(item(text(' '), link(PACKAGE, text('P')))))).length, 1);
});

test('an empty part, a part with no list, and no part give no links', () => {
  assert.deepEqual(codeLinks(undefined), []);
  assert.deepEqual(codeLinks(null), []);
  assert.deepEqual(codeLinks({ type: 'root', children: [] }), []);
  assert.deepEqual(codeLinks(part()), []);
  assert.deepEqual(codeLinks(part(list())), []);
  assert.deepEqual(codeLinks(part({ type: 'paragraph', children: [link(PACKAGE, text('A link, not a list'))] })), []);
});

test('a nested list: only the top level', () => {
  const nested = {
    type: 'listItem',
    spread: true,
    children: [
      { type: 'paragraph', children: [link(NOTEBOOKS, text('Notebooks'))] },
      list(item(link('https://example.org/inner', text('Inner')), text(': inner'))),
    ],
  };
  const links = codeLinks(part(list(nested, item(link(PACKAGE, text('Package'))))));
  assert.deepEqual(
    links.map((l) => l.title),
    ['Notebooks', 'Package'],
  );
});

test('two lists in the part: their items in order', () => {
  const links = codeLinks(part(list(item(link(NOTEBOOKS, text('One')))), list(item(link(PACKAGE, text('Two'))))));
  assert.deepEqual(
    links.map((l) => l.title),
    ['One', 'Two'],
  );
});

test('a link with no text is titled by its URL', () => {
  const [row] = codeLinks(part(list(item(link(PACKAGE)))));
  assert.equal(row.title, PACKAGE);
});

test('the icon by host: a package for PyPI, a notebook for notebooks, GitHub, else a link', () => {
  assert.equal(linkIcon(PACKAGE), 'package');
  assert.equal(linkIcon('https://test.pypi.org/project/x/'), 'package');
  assert.equal(linkIcon(NOTEBOOKS), 'notebook');
  assert.equal(linkIcon('https://github.com/QuantEcon/book-networks.companion/blob/main/ch1.ipynb'), 'notebook');
  assert.equal(linkIcon('https://colab.research.google.com/github/QuantEcon/x/blob/main/a.ipynb'), 'notebook');
  assert.equal(linkIcon('https://github.com/QuantEcon/quantecon-book-networks'), 'github');
  assert.equal(linkIcon('https://www.github.com/QuantEcon/quantecon-book-networks'), 'github');
  assert.equal(linkIcon('https://example.org/data.zip'), 'link');
  assert.equal(linkIcon('not a url'), 'link');
});

test("the website's source: described by its repository", () => {
  assert.equal(sourceDescription('https://github.com/QuantEcon/book-networks.myst'), 'book-networks.myst, on GitHub');
  assert.equal(sourceDescription('https://github.com/QuantEcon/book-networks.myst/'), 'book-networks.myst, on GitHub');
  assert.equal(
    sourceDescription('https://github.com/QuantEcon/book-networks.myst.git'),
    'book-networks.myst, on GitHub',
  );
  assert.equal(
    sourceDescription('https://github.com/QuantEcon/quantecon-theme.mystmd/tree/main/themes/book'),
    'quantecon-theme.mystmd, on GitHub',
  );
  assert.equal(sourceDescription('https://gitlab.com/group/book'), 'book, on GitLab');
  assert.equal(sourceDescription('https://codeberg.org/someone/book'), 'book, on codeberg.org');
  assert.equal(sourceDescription('https://github.com/'), 'On GitHub');
  assert.equal(sourceDescription('nonsense'), '');

  assert.deepEqual(sourceLink('https://github.com/QuantEcon/book-networks.myst'), {
    title: 'This website’s source',
    url: 'https://github.com/QuantEcon/book-networks.myst',
    description: [{ value: 'book-networks.myst, on GitHub' }],
    icon: 'source',
  });
  assert.equal(sourceLink(undefined), undefined);
  assert.equal(sourceLink(''), undefined);
});
