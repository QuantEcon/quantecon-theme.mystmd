import { useEffect, useState } from 'react';
import { MIN_OUTLINE_ENTRIES, type OutlineEntry } from '~/outline';
import { HEADER_HEIGHT } from './Header';

/**
 * The on-page outline ("On this page"): the page's level-2 headings, with
 * the one the reader is at marked (`aria-current="location"`). Not shown on
 * a page with fewer than two, and hidden below 1200px wide
 * (styles/shell.css).
 *
 * The marked entry is the first heading, in page order, inside a band from
 * the foot of the sticky header to 40% of the way down the window; while no
 * heading is in the band, the last one marked stays marked. Ported from the
 * QuantEcon Translation Manual's outline (project-translation,
 * manual/site/assets/manual.js).
 */
export function Outline({ entries }: { entries: OutlineEntry[] }) {
  const [active, setActive] = useState<string>();

  useEffect(() => {
    setActive(undefined);
    if (typeof IntersectionObserver === 'undefined') return;
    const headings = entries
      .map((entry) => document.getElementById(entry.id))
      .filter((el): el is HTMLElement => !!el);
    const inBand = new Map<Element, boolean>();
    const observer = new IntersectionObserver(
      (records) => {
        records.forEach((r) => inBand.set(r.target, r.isIntersecting));
        const first = headings.find((h) => inBand.get(h));
        if (first) setActive(first.id);
      },
      { rootMargin: `-${HEADER_HEIGHT}px 0px -60% 0px` },
    );
    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [entries]);

  if (entries.length < MIN_OUTLINE_ENTRIES) return null;
  return (
    <nav className="qm-outline" aria-label="On this page">
      <p className="qm-outline__title">On this page</p>
      <ol>
        {entries.map((entry) => (
          <li key={entry.id}>
            <a href={`#${entry.id}`} aria-current={entry.id === active ? 'location' : undefined}>
              {entry.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
