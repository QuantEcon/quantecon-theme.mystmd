/** The site's default colour scheme (app/colorScheme.ts). Requires Node 22.18+ or 23.6+ (type stripping). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { siteColorScheme } from '../../app/colorScheme.ts';

test('light when the site sets no default', () => {
  assert.equal(siteColorScheme(undefined), 'light');
  assert.equal(siteColorScheme(null), 'light');
  assert.equal(siteColorScheme(''), 'light');
});

test('each value template.yml documents', () => {
  assert.equal(siteColorScheme('light'), 'light');
  assert.equal(siteColorScheme('dark'), 'dark');
  assert.equal(siteColorScheme('system'), 'system');
});

test('in any case and with surrounding space', () => {
  assert.equal(siteColorScheme(' Dark '), 'dark');
  assert.equal(siteColorScheme('SYSTEM'), 'system');
  assert.equal(siteColorScheme('Light'), 'light');
});

test('light, not the OS preference, for a value it does not know', () => {
  for (const value of ['ligth', 'auto', 'Light mode', 'os', 42, true, ['dark'], { scheme: 'dark' }]) {
    assert.equal(siteColorScheme(value), 'light', JSON.stringify(value));
  }
});
