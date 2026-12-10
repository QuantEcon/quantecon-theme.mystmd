/**
 * The date part of a frontmatter `date`, as written: "2026-10-06" from
 * "2026-10-06", "2026-10-06T23:30:00-05:00" or "2026-10-06 08:00". The
 * digits are read from the string and never pass through `Date`, so a time
 * near midnight, or an offset, cannot move the day. Anything that does not
 * start with a real calendar date (an empty string, "not a date",
 * "2026-02-30", or a value that is not a string) gives `undefined`.
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */
export function dateOf(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?=$|[T ])/);
  if (!match) return undefined;
  const [, year, month, day] = match;
  const m = Number(month);
  const d = Number(day);
  if (m < 1 || m > 12 || d < 1 || d > daysIn(Number(year), m)) return undefined;
  return `${year}-${month}-${day}`;
}

function daysIn(year: number, month: number): number {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/**
 * The date a page shows as "Last updated": its frontmatter `date` (dateOf),
 * or `undefined` for none.
 *
 * mystmd copies a `date` set in myst.yml's `project` into every page that
 * sets none, and the page's JSON does not say which it was. So a page date
 * that is the project's date is taken as the project's and not shown, and
 * only a page's own date is. A page that sets the same day as the project
 * shows nothing.
 */
export function lastUpdated(pageDate: unknown, projectDate?: unknown): string | undefined {
  const date = dateOf(pageDate);
  if (!date || date === dateOf(projectDate)) return undefined;
  return date;
}
