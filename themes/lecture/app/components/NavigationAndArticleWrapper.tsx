import {
  BannerStateProvider,
  TabStateProvider,
  UiStateProvider,
  useThemeTop,
} from '@myst-theme/providers';
import { Toolbar } from './toolbar/Toolbar';
import { ContentsSidebar } from './ContentsSidebar';

/**
 * The toolbar, the contents drawer and the article.
 *
 * `hide_toc` and `hideSearch` are the `hide_toc` and `hide_search` options,
 * a page's `site:` value over the site-wide one (Page.tsx). `hide_toc` drops
 * the drawer and its toolbar toggle; `hideSearch` drops the search control,
 * and with it the Ctrl/Cmd+K shortcut, which the control owns.
 */
function NavigationAndArticleWrapperInternal({
  children,
  hide_toc,
  hideSearch,
}: {
  hide_toc?: boolean;
  hideSearch?: boolean;
  children: React.ReactNode;
}) {
  const top = useThemeTop();
  return (
    <>
      <Toolbar hideToc={hide_toc} hideSearch={hideSearch} />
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
  hide_toc,
  hideSearch,
}: {
  hide_toc?: boolean;
  hideSearch?: boolean;
  children: React.ReactNode;
}) {
  return (
    <UiStateProvider>
      <BannerStateProvider>
        <NavigationAndArticleWrapperInternal
          children={children}
          hide_toc={hide_toc}
          hideSearch={hideSearch}
        />
      </BannerStateProvider>
    </UiStateProvider>
  );
}
