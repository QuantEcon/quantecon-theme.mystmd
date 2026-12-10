import { ErrorDocumentNotFound, ErrorUnhandled } from '@myst-theme/site';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { NavigationAndArticleWrapper } from '~/components/NavigationAndArticleWrapper';

export function ErrorPage() {
  const error = useRouteError();
  // No page, so the wrapper applies the site-wide hide_toc and hide_search.
  return (
    <NavigationAndArticleWrapper>
      <main className="article">
        {isRouteErrorResponse(error) ? (
          <ErrorDocumentNotFound />
        ) : (
          <ErrorUnhandled error={error as any} />
        )}
      </main>
    </NavigationAndArticleWrapper>
  );
}
