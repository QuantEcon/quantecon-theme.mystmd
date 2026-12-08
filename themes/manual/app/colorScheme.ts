import type { DefaultColorScheme } from '@quantecon/theme-common/colorScheme';

/**
 * The scheme a reader sees until they choose one with the toggle, from the
 * site's `default_color_scheme` option (template.yml): `light`, `dark` or
 * `system`, in any case and with surrounding space. Anything else, including
 * no value or a misspelt one, is `light`, the theme's default, never the OS
 * preference.
 *
 * Only a type is imported, so tests/unit runs this under `node --test`.
 */
export function siteColorScheme(value: unknown): DefaultColorScheme {
  const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return v === 'dark' || v === 'system' ? v : 'light';
}
