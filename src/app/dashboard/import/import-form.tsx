'use client';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { importAction } from '../actions';

export function ImportForm() {
  const [state, action, pending] = useActionState(importAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input
        type="file"
        name="file"
        accept=".csv,text/csv"
        required
        aria-label="CSV file"
        className="w-full rounded-xl border border-dashed border-input bg-muted/50 p-5 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-4 file:py-2 file:font-medium file:text-secondary-foreground"
      />
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? 'Importing…' : 'Import orders'}
      </Button>
    </form>
  );
}
