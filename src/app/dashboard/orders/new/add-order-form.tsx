'use client';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { ManualField } from '@/lib/domain/manual-order';
import { addOrderAction } from '../../actions';

type Field = {
  name: ManualField;
  label: string;
  placeholder: string;
  type?: string;
  inputMode?: 'tel' | 'decimal';
  long?: boolean;
  optional?: boolean;
  half?: boolean;
};

const FIELDS: Field[] = [
  { name: 'customerName', label: 'Customer name', placeholder: 'Ayesha Khan' },
  { name: 'phone', label: 'WhatsApp number', placeholder: '0300 1234567', type: 'tel', inputMode: 'tel', half: true },
  { name: 'codAmount', label: 'Cash to collect (Rs)', placeholder: '2,499', inputMode: 'decimal', half: true },
  { name: 'address', label: 'Full address', placeholder: 'House 12, Street 5, Gulberg III', long: true },
  { name: 'city', label: 'City', placeholder: 'Lahore', half: true },
  { name: 'externalOrderId', label: 'Order number (optional)', placeholder: 'Created for you', optional: true, half: true },
  { name: 'itemsSummary', label: 'Items (optional)', placeholder: 'Black Hoodie (L) ×1', optional: true },
];

export function AddOrderForm() {
  const [state, action, pending] = useActionState(addOrderAction, undefined);
  return (
    <form action={action} noValidate className="grid grid-cols-1 gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-2">
      {FIELDS.map((f) => {
        const error = state?.errors[f.name];
        const props = {
          id: f.name,
          name: f.name,
          placeholder: f.placeholder,
          defaultValue: state?.values[f.name],
          required: !f.optional,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': error ? `${f.name}-error` : undefined,
        };
        return (
          <div key={f.name} className={`flex flex-col gap-1.5 ${f.half ? '' : 'sm:col-span-2'}`}>
            <Label htmlFor={f.name}>{f.label}</Label>
            {f.long ? <Textarea rows={2} {...props} /> : <Input type={f.type ?? 'text'} inputMode={f.inputMode} {...props} />}
            {error && (
              <p id={`${f.name}-error`} className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
        );
      })}
      {state?.errors.form && (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {state.errors.form}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending} className="sm:col-span-2 sm:w-fit">
        {pending ? 'Saving…' : 'Save order'}
      </Button>
    </form>
  );
}
