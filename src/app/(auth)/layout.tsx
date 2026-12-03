import { Check } from 'lucide-react';
import Link from 'next/link';
import { Brand } from '@/components/brand';

const POINTS = ['Know which COD orders are risky, and why', 'Customers confirm with one tap on WhatsApp', 'Export only confirmed orders to your courier'];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh flex-1 grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
      <aside className="flex flex-col bg-sidebar p-4 text-sidebar-foreground lg:p-10">
        <Link href="/" className="w-fit">
          <Brand />
        </Link>
        <div className="my-auto hidden max-w-md lg:block">
          <p className="text-3xl leading-snug font-semibold text-balance text-white">Ship the orders people actually want.</p>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p) => (
              <li key={p} className="flex gap-3">
                <Check className="mt-0.5 size-5 shrink-0 text-emerald-400" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      {children}
    </div>
  );
}
