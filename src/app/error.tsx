'use client';
/**
 * Error boundary (SPEC §10.7): generic message plus a short reference. In
 * production Next.js replaces server error messages with a `digest`, which
 * also appears in the server log, so it serves as the errorId.
 */
export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground">Please try again. If it keeps happening, share this reference with support.</p>
      {error.digest && <code className="mx-auto rounded bg-muted px-2 py-1 text-sm">errorId: {error.digest}</code>}
      <button type="button" onClick={() => retry()} className="mx-auto underline">
        Try again
      </button>
    </main>
  );
}
