import { LogOut } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { requireAdmin } from '@/lib/auth/admin';
import { display } from '@/lib/ui/fonts';
import { logoutAction } from '../(auth)/actions';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<'/admin'>) {
  await requireAdmin();
  return (
    <div className={`${display.variable} font-display flex min-h-dvh flex-1 flex-col`}>
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3 lg:px-8">
          <Link href="/admin" aria-label="Admin home">
            <Brand />
          </Link>
          <span className="rounded-md bg-tape px-2 py-0.5 text-xs font-semibold text-tape-foreground">Admin</span>
          <Link href="/dashboard" className="ml-auto text-sm text-sidebar-foreground/80 hover:text-sidebar-accent-foreground hover:underline">
            My store
          </Link>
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
      </header>
      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pt-6 pb-10 lg:px-8">{children}</main>
    </div>
  );
}
