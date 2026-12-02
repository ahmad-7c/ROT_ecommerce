import type { Metadata } from 'next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { requireSession } from '@/lib/auth/session';
import { getStore } from '@/lib/db/repo/stores';
import { SettingsForm } from './settings-form';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const { storeId } = await requireSession();
  const store = await getStore(storeId);
  if (!store) throw new Error('session store missing');
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Store settings</CardTitle>
        <CardDescription>
          Placeholders: {'{customer_name}'} {'{store_name}'} {'{order_id}'} {'{amount}'} {'{link}'}. {'{link}'} is required.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <SettingsForm
          initial={{
            name: store.name,
            messageTemplate: store.messageTemplate,
            confirmLinkTtlHours: store.confirmLinkTtlHours,
            avgShippingCostRs: store.avgShippingCostRs,
          }}
        />
      </CardContent>
    </Card>
  );
}
