'use client';
import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { renderTemplate } from '@/lib/domain/template';
import { settingsAction } from '../actions';

type Initial = { name: string; messageTemplate: string; confirmLinkTtlHours: number; avgShippingCostRs: number };

export function SettingsForm({ initial }: { initial: Initial }) {
  const [state, action, pending] = useActionState(settingsAction, undefined);
  const [name, setName] = useState(initial.name);
  const [template, setTemplate] = useState(initial.messageTemplate);

  // Live preview uses the same pure renderer as the server.
  const preview = renderTemplate(template, {
    customer_name: 'Ayesha',
    store_name: name || 'Your store',
    order_id: '#1042',
    amount: '2,499',
    link: 'https://rtoguard.example/c/…',
  });
  const err = (k: string) =>
    state?.fieldErrors?.[k]?.map((m) => (
      <p key={m} className="text-sm text-destructive">
        {m}
      </p>
    ));

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Store name (shown to customers)</Label>
        <Input id="name" name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        {err('name')}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="messageTemplate">WhatsApp message template</Label>
        <Textarea
          id="messageTemplate"
          name="messageTemplate"
          rows={6}
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
          maxLength={1000}
        />
        {err('messageTemplate')}
        <p className="text-xs text-muted-foreground">Preview</p>
        <pre className="max-w-md whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-emerald-100 p-4 font-sans text-sm text-emerald-950">{preview}</pre>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirmLinkTtlHours">Link valid for (hours)</Label>
          <Input id="confirmLinkTtlHours" name="confirmLinkTtlHours" type="number" min={1} max={720} defaultValue={initial.confirmLinkTtlHours} />
          {err('confirmLinkTtlHours')}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="avgShippingCostRs">Avg shipping cost per direction (Rs)</Label>
          <Input id="avgShippingCostRs" name="avgShippingCostRs" type="number" min={0} defaultValue={initial.avgShippingCostRs} />
          {err('avgShippingCostRs')}
        </div>
      </div>
      {state?.ok && (
        <p role="status" className="text-sm text-emerald-700">
          Settings saved.
        </p>
      )}
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? 'Saving…' : 'Save settings'}
      </Button>
    </form>
  );
}
