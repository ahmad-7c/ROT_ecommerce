import { LogOut, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { HelpLinks } from '@/components/site-shell';
import { isAdmin } from '@/lib/auth/admin';
import { requireSession } from '@/lib/auth/session';
import { getStore } from '@/lib/db/repo/stores';
import { display } from '@/lib/ui/fonts';
import { logoutAction } from '../(auth)/actions';
import { BottomNav, SideNav } from './nav';

export default async function DashboardLayout({ children }: LayoutProps<'/dashboard'>) {
  const session = await requireSession();
  const [store, admin] = await Promise.all([getStore(session.storeId), isAdmin(session)]);
  return (
    <div className={`${display.variable} font-display flex min-h-dvh flex-1 flex-col lg:grid lg:grid-cols-[15rem_1fr]`}>
      <aside className="sticky top-0 z-20 flex items-center gap-3 bg-sidebar px-4 py-3 text-sidebar-foreground lg:h-dvh lg:flex-col lg:items-stretch lg:gap-6 lg:p-4">
        <Link href="/dashboard" aria-label="RTO Guard home">
          <Brand />
        </Link>
        <div className="hidden lg:block">
          <SideNav />
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-3 lg:mt-auto lg:ml-0 lg:border-t lg:border-sidebar-border lg:pt-4">
          {admin && (
            <Link
              href="/admin"
              aria-label="Admin"
              title="Admin"
              className="grid size-9 place-items-center rounded-lg text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <ShieldCheck className="size-4.5" aria-hidden />
            </Link>
          )}
          <span className="min-w-0 flex-1 truncate text-sm text-sidebar-foreground/80">{store?.name}</span>
          <form action={logoutAction}>
            <button
              type="submit"
              aria-label="Log out"
              title="Log out"
              className="grid size-9 place-items-center rounded-lg text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <LogOut className="size-4.5" aria-hidden />
            </button>
          </form>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pt-6 pb-24 lg:px-8 lg:pb-10">
        {children}
        <footer className="mt-12 border-t pt-5 text-sm text-muted-foreground">
          <HelpLinks />
        </footer>
      </main>
      <BottomNav />
    </div>
  );
}
