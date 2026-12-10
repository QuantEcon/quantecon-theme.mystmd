import { ErrorDocumentNotFound, ErrorUnhandled } from '@myst-theme/site';
import { isRouteErrorResponse, useRouteError } from 'react-router';

/** A missing page or a loader failure. */
export function ErrorPage() {
  const error = useRouteError();
  return (
    <main id="skip-to-article" className="px-4">
      {isRouteErrorResponse(error) ? <ErrorDocumentNotFound /> : <ErrorUnhandled error={error as any} />}
    </main>
  );
}
