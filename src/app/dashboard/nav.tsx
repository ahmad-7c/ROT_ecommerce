'use client';
import { ChartColumn, Package, Send, Settings, Upload, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/dashboard', label: 'Orders', icon: Package },
  { href: '/dashboard/queue', label: 'Send queue', short: 'Send', icon: Send },
  { href: '/dashboard/import', label: 'Import', icon: Upload },
  { href: '/dashboard/insights', label: 'Insights', icon: ChartColumn },
  { href: '/dashboard/customers', label: 'Customers', icon: Users },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

function useActive() {
  const path = usePathname();
  return (href: string) =>
    href === '/dashboard' ? path === href || path.startsWith('/dashboard/orders') : path === href || path.startsWith(`${href}/`);
}

export function SideNav() {
  const active = useActive();
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={active(href) ? 'page' : undefined}
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground"
        >
          <Icon className="size-4.5" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function BottomNav() {
  const active = useActive();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      {NAV.map(({ href, label, short, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-label={label}
          aria-current={active(href) ? 'page' : undefined}
          className="flex min-h-14 flex-col items-center justify-center gap-1 text-[0.625rem] font-medium text-muted-foreground aria-[current=page]:text-primary"
        >
          <Icon className="size-5" aria-hidden />
          {short ?? label}
        </Link>
      ))}
    </nav>
  );
}
