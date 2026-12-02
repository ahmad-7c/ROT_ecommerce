import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { requireSession } from '@/lib/auth/session';
import { getStore } from '@/lib/db/repo/stores';
import { logoutAction } from '../(auth)/actions';

const NAV = [
  { href: '/dashboard', label: 'Orders' },
  { href: '/dashboard/import', label: 'Import' },
  { href: '/dashboard/customers', label: 'Customers' },
  { href: '/dashboard/settings', label: 'Settings' },
];

export default async function DashboardLayout({ children }: LayoutProps<'/dashboard'>) {
  const { storeId } = await requireSession();
  const store = await getStore(storeId);
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/dashboard" className="font-semibold">
            RTO Guard
          </Link>
          <span className="text-sm text-muted-foreground">{store?.name}</span>
          <nav className="flex flex-1 flex-wrap gap-4 text-sm">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="hover:underline">
                {n.label}
              </Link>
            ))}
          </nav>
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="sm">
              Log out
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
