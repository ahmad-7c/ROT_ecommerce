import type { Metadata } from 'next';
import { PageHeader } from '@/components/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { requireSession } from '@/lib/auth/session';
import { getStore } from '@/lib/db/repo/stores';
import { SettingsForm } from './settings-form';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const { storeId } = await requireSession();
  const store = await getStore(storeId);
  if (!store) throw new Error('session store missing');
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title="Settings" />
      <Card>
      <CardContent>
        <p className="mb-4 text-sm text-muted-foreground">
          Message placeholders: {'{customer_name}'} {'{store_name}'} {'{order_id}'} {'{amount}'} {'{link}'}. {'{link}'} is required.
        </p>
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
    </div>
  );
}
