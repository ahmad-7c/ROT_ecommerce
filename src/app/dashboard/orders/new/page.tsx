import type { Metadata } from 'next';
import { PageHeader } from '@/components/page-header';
import { requireSession } from '@/lib/auth/session';
import { AddOrderForm } from './add-order-form';

export const metadata: Metadata = { title: 'Add order' };

export default async function NewOrderPage() {
  await requireSession();
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <PageHeader title="Add an order" description="For orders from Instagram, WhatsApp or a phone call. It is scored like any other order." />
      <AddOrderForm />
    </div>
  );
}
