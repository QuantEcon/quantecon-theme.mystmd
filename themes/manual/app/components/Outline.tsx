import { useEffect, useState } from 'react';
import { bandMargin, showsOutline, type OutlineEntry } from '~/outline';
import { HEADER_HEIGHT } from './Header';

/**
 * The on-page outline ("On this page"): the page's level-2 headings, with
 * the one the reader is at marked (`aria-current="location"`). Not shown on
 * a page with fewer than two, and hidden below 1200px wide
 * (styles/shell.css).
 *
 * The marked entry is the first heading, in page order, inside a band from
 * the foot of the sticky header to 40% of the way down the window; while no
 * heading is in the band, the last one marked stays marked. The band is set
 * in pixels from the window's height (app/outline.ts), and set again when
 * the window is resized. Ported from the QuantEcon Translation Manual's
 * outline (project-translation, manual/site/assets/manual.js).
 */
export function Outline({ entries }: { entries: OutlineEntry[] }) {
  const [active, setActive] = useState<string>();
  const [windowHeight, setWindowHeight] = useState<number>();

  // A new page starts with nothing marked.
  useEffect(() => setActive(undefined), [entries]);

  useEffect(() => {
    const update = () => setWindowHeight(window.innerHeight);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    if (windowHeight === undefined || typeof IntersectionObserver === 'undefined') return;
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
      { rootMargin: bandMargin(windowHeight, HEADER_HEIGHT) },
    );
    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [entries, windowHeight]);

  if (!showsOutline(entries)) return null;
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
