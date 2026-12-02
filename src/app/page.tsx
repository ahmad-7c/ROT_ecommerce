import Link from 'next/link';
import { redirect } from 'next/navigation';
import { buttonVariants } from '@/components/ui/button';
import { getSession } from '@/lib/auth/session';

export default async function Home() {
  if (await getSession()) redirect('/dashboard');
  return (
    <main className="mx-auto flex max-w-xl flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="text-3xl font-semibold">RTO Guard</h1>
      <p className="text-muted-foreground">
        Confirm Cash-on-Delivery orders over WhatsApp before you ship, see which orders are risky and why, and stop
        sending parcels to repeat refusers.
      </p>
      <div className="flex gap-3">
        <Link href="/signup" className={buttonVariants({ size: 'lg' })}>
          Create a store
        </Link>
        <Link href="/login" className={buttonVariants({ size: 'lg', variant: 'outline' })}>
          Log in
        </Link>
      </div>
    </main>
  );
}
