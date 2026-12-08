/**
 * The site options the manual theme reads. Every key is declared in
 * template.yml: the MyST CLI drops any `site.options` key the template does
 * not declare, so keep the two in step.
 */
export interface ManualOptions {
  /** `light` (the default), `dark` or `system`: the scheme a reader sees before choosing one. */
  default_color_scheme?: string;
  favicon?: string;
  analytics_google?: string;
  analytics_plausible?: string;
}
