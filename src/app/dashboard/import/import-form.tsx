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
        className="text-sm file:mr-3 file:rounded-md file:border file:bg-muted file:px-3 file:py-1.5"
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
