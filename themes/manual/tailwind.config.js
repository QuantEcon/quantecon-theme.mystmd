const mystTheme = require('@myst-theme/styles');

// As in themes/lecture and themes/book: @myst-theme/styles' globs assume a
// node_modules beside the theme, but the workspace hoists dependencies to the
// repository root.
const content = [
  ...mystTheme.content.map((glob) =>
    glob.startsWith('node_modules/') ? `../../${glob}` : glob,
  ),
  // The shared package's own sources only: a glob over all of it would also
  // scan packages/common/node_modules, where npm may nest type packages.
  '../../packages/common/*.{ts,tsx}',
  '../../packages/common/!(node_modules)/**/*.{ts,tsx}',
];

module.exports = {
  darkMode: 'class',
  content,
  theme: {
    extend: {
      ...mystTheme.themeExtensions,
      // The base faces, and the `font-sans` / `font-mono` utilities the
      // stock components use, are the theme's (styles/tokens.css).
      fontFamily: {
        sans: 'var(--qm-font-body)',
        mono: 'var(--qm-font-mono)',
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
  safelist: mystTheme.safeList,
};
