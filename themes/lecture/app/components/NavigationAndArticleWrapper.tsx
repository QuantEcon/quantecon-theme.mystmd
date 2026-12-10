import {
  BannerStateProvider,
  TabStateProvider,
  UiStateProvider,
  useSiteManifest,
  useThemeTop,
} from '@myst-theme/providers';
import { layoutOptions } from '~/layoutOptions';
import type { TemplateOptions } from '~/types';
import { Toolbar } from './toolbar/Toolbar';
import { ContentsSidebar } from './ContentsSidebar';

/**
 * The toolbar, the contents drawer and the article.
 *
 * `page` is the page's own `site:` frontmatter block (Page.tsx), and absent
 * on the not-found page (ErrorPage.tsx). The `hide_toc` and `hide_search`
 * options are merged here, in one place for every page, by layoutOptions():
 * the page's values over the site-wide ones, which the not-found page gets on
 * their own. `hide_toc` drops the drawer and its toolbar toggle; `hide_search`
 * drops the search control, and with it the Ctrl/Cmd+K shortcut, which the
 * control owns.
 */
function NavigationAndArticleWrapperInternal({
  children,
  page,
}: {
  page?: TemplateOptions;
  children: React.ReactNode;
}) {
  const top = useThemeTop();
  const site = useSiteManifest()?.options as TemplateOptions | undefined;
  const { hide_toc, hide_search } = layoutOptions(site, page);
  return (
    <>
      <Toolbar hideToc={hide_toc} hideSearch={hide_search} />
      {!hide_toc && <ContentsSidebar />}
      <TabStateProvider>
        <article className="article content" style={{ marginTop: top }}>
          {children}
        </article>
      </TabStateProvider>
    </>
  );
}

export function NavigationAndArticleWrapper({
  children,
  page,
}: {
  page?: TemplateOptions;
  children: React.ReactNode;
}) {
  return (
    <UiStateProvider>
      <BannerStateProvider>
        <NavigationAndArticleWrapperInternal children={children} page={page} />
      </BannerStateProvider>
    </UiStateProvider>
  );
}
