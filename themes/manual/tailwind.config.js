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
      // The shared components (packages/common: Search, Tooltip) are written
      // against the lecture palette's names; here they take the tokens.
      colors: {
        // The `myst-*` colours (CSS custom properties) that @myst-theme/styles'
        // own stylesheets apply.
        ...mystTheme.themeExtensions.colors,
        'qepage-dark': 'var(--qm-surface)',
        'qetoolbar-light': 'var(--qm-surface)',
        'qetoolbar-dark': 'var(--qm-surface-2)',
        'qetoolbar-border': 'var(--qm-rule)',
        'qetext-light': 'var(--qm-fg)',
        'qetext-dark': 'var(--qm-fg)',
        'qetext-dark-muted': 'var(--qm-muted)',
        'qeborder-blue': 'var(--qm-accent)',
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
  safelist: mystTheme.safeList,
};
