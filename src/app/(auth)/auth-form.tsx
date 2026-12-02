'use client';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { AuthFormState } from './actions';

type Field = { name: string; label: string; type: string; autoComplete: string; hint?: string };

export function AuthForm(props: {
  action: (prev: AuthFormState, form: FormData) => Promise<AuthFormState>;
  fields: Field[];
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(props.action, undefined);
  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {props.fields.map((f) => (
        <div key={f.name} className="flex flex-col gap-1.5">
          <Label htmlFor={f.name}>{f.label}</Label>
          <Input id={f.name} name={f.name} type={f.type} autoComplete={f.autoComplete} required />
          {f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>}
          {state?.fieldErrors?.[f.name]?.map((m) => (
            <p key={m} className="text-sm text-destructive">
              {m}
            </p>
          ))}
        </div>
      ))}
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Please wait…' : props.submitLabel}
      </Button>
    </form>
  );
}
