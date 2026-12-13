// The site's logo at the foot of the contents rail (app/railLogo.ts), from
// its `logo`, `logo_dark`, `logo_alt` and `logo_url` options: off unless
// `logo` is set, the dark logo only when set, empty alt text by default, and
// a link only to an http or https URL, as the URL parser reads it, named by
// its host when the logo has no alt text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { railLogo } from '../../app/railLogo.ts';

const LOGO = '/qe-menubar-logo-0123abcd.svg';
const DARK = '/qe-logo-large-4567ef01.png';

test('no logo, no logo: a site that sets none, or sets it empty, keeps the rail as it was', () => {
  for (const options of [undefined, {}, { logo: '' }, { logo: '  ' }, { logo: 42 }, { logo_dark: DARK }]) {
    assert.equal(railLogo(options), null, JSON.stringify(options));
  }
});

test('a logo alone: shown in both schemes, decorative, not a link', () => {
  assert.deepEqual(railLogo({ logo: LOGO }), { src: LOGO, alt: '' });
});

test('a dark logo, alt text and a link, each as the site writes it, trimmed', () => {
  assert.deepEqual(
    railLogo({ logo: LOGO, logo_dark: DARK, logo_alt: ' QuantEcon ', logo_url: ' https://quantecon.org ' }),
    { src: LOGO, dark: DARK, alt: 'QuantEcon', href: 'https://quantecon.org/', host: 'quantecon.org' },
  );
});

test("a link's host, without a leading www., names it when the logo has no alt text", () => {
  assert.equal(railLogo({ logo: LOGO, logo_url: 'https://www.example.org/about/' })?.host, 'example.org');
  assert.equal(railLogo({ logo: LOGO, logo_url: 'http://docs.example.org:8080/' })?.host, 'docs.example.org');
});

test('a URL written without its slashes links where its name says, not to a page of the site', () => {
  // A browser reads the href `https:quantecon.org` on an https page as a
  // path on the site; the link must go to the host it is named by.
  const logo = railLogo({ logo: LOGO, logo_url: 'https:quantecon.org' });
  assert.equal(logo?.host, 'quantecon.org');
  assert.equal(logo?.href, 'https://quantecon.org/');
  // The href is absolute: it resolves to itself on any page of any site.
  for (const page of ['https://manual.example.org/guides/intro/', 'http://localhost:3131/']) {
    assert.equal(new URL(logo.href, page).href, logo.href, page);
    assert.equal(new URL(logo.href, page).hostname, logo.host, page);
  }
});

test('only an http or https URL makes a link', () => {
  for (const logo_url of ['javascript:alert(1)', 'mailto:contact@quantecon.org', '/about/', 'quantecon.org', '', 7]) {
    const logo = railLogo({ logo: LOGO, logo_url });
    assert.equal(logo?.href, undefined, String(logo_url));
    assert.equal(logo?.host, undefined, String(logo_url));
  }
});

test('an empty dark logo or alt text is none', () => {
  assert.deepEqual(railLogo({ logo: LOGO, logo_dark: ' ', logo_alt: '' }), { src: LOGO, alt: '' });
});
