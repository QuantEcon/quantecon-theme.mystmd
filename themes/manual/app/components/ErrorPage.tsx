import { ErrorDocumentNotFound, ErrorUnhandled } from '@myst-theme/site';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { ManualShell } from './Shell';

/** A missing page or a loader failure, in the page shell. */
export function ErrorPage() {
  const error = useRouteError();
  return (
    <ManualShell>
      <div className="qm-doc prose">
        {isRouteErrorResponse(error) ? <ErrorDocumentNotFound /> : <ErrorUnhandled error={error as any} />}
      </div>
    </ManualShell>
  );
}
