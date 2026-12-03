import { Check } from 'lucide-react';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { display } from '@/lib/ui/fonts';

const POINTS = ['See which COD orders are risky, and why', 'Let customers confirm or cancel with one tap', 'Book your courier only for confirmed orders'];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${display.variable} grid bg-card font-display min-h-dvh flex-1 grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1`}>
      <aside className="flex flex-col bg-sidebar p-4 text-sidebar-foreground lg:p-10">
        <Link href="/" className="w-fit text-white">
          <Brand />
        </Link>
        <div className="my-auto hidden max-w-md lg:block">
          <p className="text-5xl leading-[1.08] font-bold tracking-tight text-balance text-white">Stop paying for parcels that come back.</p>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p) => (
              <li key={p} className="flex gap-3">
                <Check className="mt-0.5 size-5 shrink-0 text-tape" aria-hidden />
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
