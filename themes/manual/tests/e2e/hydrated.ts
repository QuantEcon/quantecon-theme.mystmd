import type { Page } from '@playwright/test';

/** Collects uncaught errors, including React hydration errors (#418/#423). */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/**
 * Waits until React has hydrated the page, so that `errors` holds any
 * hydration error. `page.goto` returns at `load`, before hydration: the client
 * entry is a dynamic import and hydrates in a transition. React Router's
 * <ScrollRestoration> (in the shared Document) sets `history.scrollRestoration`
 * to "manual" in an effect, and React runs effects only after it has committed
 * the hydrated tree and reported any mismatch. A `__reactFiber$` key on an
 * element comes too early: React adds it while rendering, before that report.
 * It sets "auto" again when the page is hidden, so this also waits correctly
 * after a reload or a navigation.
 */
export async function hydrated(page: Page) {
  await page.waitForFunction(() => history.scrollRestoration === 'manual');
}
