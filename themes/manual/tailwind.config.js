const mystTheme = require('@myst-theme/styles');

// As in themes/lecture and themes/book: @myst-theme/styles' globs assume a
// node_modules beside the theme, but the workspace hoists dependencies to the
// repository root.
const content = [
  ...mystTheme.content.map((glob) =>
    glob.startsWith('node_modules/') ? `../../${glob}` : glob,
  ),
  '../../packages/common/**/*.{ts,tsx}',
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
