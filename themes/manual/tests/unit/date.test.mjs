/**
 * A page's "Last updated" date (app/date.ts). Requires Node 22.18+ or 23.6+
 * (type stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dateOf, lastUpdated } from '../../app/date.ts';

test('a plain date is shown as written', () => {
  assert.equal(dateOf('2026-10-06'), '2026-10-06');
  assert.equal(dateOf(' 2026-10-06 '), '2026-10-06');
  assert.equal(dateOf('2024-02-29'), '2024-02-29');
});

test('a date with a time and an offset keeps its own day', () => {
  assert.equal(dateOf('2026-10-06T23:30:00-05:00'), '2026-10-06');
  assert.equal(dateOf('2026-10-06T00:30:00+02:00'), '2026-10-06');
  assert.equal(dateOf('2026-10-06 08:00'), '2026-10-06');
});

test('a date near midnight UTC keeps its day, whatever the local time zone', () => {
  const saved = process.env.TZ;
  try {
    // Node applies a change to TZ at once. In each zone but UTC, a `Date`
    // made from at least one of these strings falls on another local day.
    for (const zone of ['UTC', 'America/New_York', 'Pacific/Pago_Pago', 'Asia/Tokyo', 'Pacific/Kiritimati']) {
      process.env.TZ = zone;
      assert.equal(dateOf('2026-10-06'), '2026-10-06', zone);
      assert.equal(dateOf('2026-10-06T00:00:00Z'), '2026-10-06', zone);
      assert.equal(dateOf('2026-10-06T23:59:59Z'), '2026-10-06', zone);
      assert.equal(dateOf('2026-12-31T23:59:59.999Z'), '2026-12-31', zone);
    }
  } finally {
    if (saved === undefined) delete process.env.TZ;
    else process.env.TZ = saved;
  }
});

test('no date, an empty one or an invalid one gives nothing', () => {
  for (const value of [
    undefined,
    null,
    '',
    '   ',
    'not a date',
    '2026-10',
    '2026',
    '06/10/2026',
    'Tue, 6 Oct 2026',
    '2026-13-01',
    '2026-00-10',
    '2026-02-30',
    '2025-02-29',
    '2026-10-32',
    '2026-10-06x',
    '20261006',
    20261006,
    new Date('2026-10-06'),
    {},
  ]) {
    assert.equal(dateOf(value), undefined, String(value));
  }
});

test("a page's own date is shown", () => {
  assert.equal(lastUpdated('2026-10-06'), '2026-10-06');
  assert.equal(lastUpdated('2026-10-06', undefined), '2026-10-06');
  assert.equal(lastUpdated('2026-10-06', '2025-01-15'), '2026-10-06');
});

test("a page with no date, or with the project's, shows nothing", () => {
  assert.equal(lastUpdated(undefined), undefined);
  assert.equal(lastUpdated(undefined, '2025-01-15'), undefined);
  assert.equal(lastUpdated('', '2025-01-15'), undefined);
  assert.equal(lastUpdated('not a date'), undefined);
  // mystmd fills a page's `date` from the project's when the page sets none.
  assert.equal(lastUpdated('2025-01-15', '2025-01-15'), undefined);
  // An invalid project date does not hide a page's own.
  assert.equal(lastUpdated('2026-10-06', 'not a date'), '2026-10-06');
});
