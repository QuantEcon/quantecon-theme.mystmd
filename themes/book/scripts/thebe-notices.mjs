/**
 * Finishes `copy-thebe-assets` (npm run build:thebe) in two ways.
 *
 * - It copies Thebe's licence notices. Each bundle with third-party code
 *   compiled in opens with a pointer such as "For license information please
 *   see thebe-core.min.js.LICENSE.txt", and the notice sits beside it in the
 *   package. copy-thebe-assets copies only the `*.js` files and
 *   thebe-core.css, and the MIT and Apache-2.0 licences ask that the notices
 *   go with every copy of the code.
 * - It fails the build if a bundle is missing, or a bundle's notice is.
 *   copy-thebe-assets prints "Skipping Copy Step!" and exits 0 when a
 *   library does not resolve, so a release would otherwise ship without
 *   Thebe and nothing would fail.
 *
 * Usage: node scripts/thebe-notices.mjs <output_dir>
 */
import { closeSync, copyFileSync, existsSync, openSync, readdirSync, readSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

const out = process.argv[2];
if (!out) {
  console.error('Usage: node scripts/thebe-notices.mjs <output_dir>');
  process.exit(1);
}

const require = createRequire(import.meta.url);
// The folders copy-thebe-assets copies each library's bundles from, found as it finds them.
const libraries = {
  'thebe-core': () => resolve(dirname(require.resolve('thebe-core')), '..', 'lib'),
  'thebe-lite': () => dirname(require.resolve('thebe-lite')),
};

const problems = [];
for (const [name, folder] of Object.entries(libraries)) {
  let from;
  try {
    from = folder();
  } catch {
    problems.push(`${name} does not resolve; run npm ci`);
    continue;
  }
  if (!existsSync(join(out, `${name}.min.js`))) problems.push(`${name}.min.js was not copied to ${out}`);
  const notices = readdirSync(from).filter((f) => f.endsWith('.LICENSE.txt'));
  for (const notice of notices) copyFileSync(join(from, notice), join(out, notice));
  console.log(`Copied ${notices.length} licence notices from ${name} to ${out}`);
}

// Every bundle that points to a notice has it beside it.
const head = Buffer.alloc(512);
for (const bundle of readdirSync(out).filter((f) => /thebe-(core|lite)\.min\.js$/.test(f))) {
  const fd = openSync(join(out, bundle), 'r');
  const text = head.toString('utf8', 0, readSync(fd, head, 0, head.length, 0));
  closeSync(fd);
  const notice = /please see (\S+\.LICENSE\.txt)/.exec(text)?.[1];
  if (notice && !existsSync(join(out, notice))) problems.push(`${bundle} points to ${notice}, which is missing`);
}

if (problems.length) {
  for (const problem of problems) console.error(`thebe-notices: ${problem}`);
  process.exit(1);
}
