/**
 * Where "Skip to the text" goes: an empty mark at the start of a page's text,
 * as in the lecture theme. Upstream's click handler first calls `focus()` on
 * what comes after its target, so a target with nothing after it, such as
 * `<main>`, threw an error and left the reader at the link.
 */
export function SkipTarget() {
  return <div id="skip-to-article" />;
}
