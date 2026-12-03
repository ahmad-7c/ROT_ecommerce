import { Check } from 'lucide-react';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { display } from '@/lib/ui/fonts';

const POINTS = ['See which COD orders are risky, and why', 'Let customers confirm or cancel with one tap', 'Book your courier only for confirmed orders'];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${display.variable} grid min-h-dvh flex-1 grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1`}>
      <aside className="flex flex-col bg-tape p-4 text-tape-foreground lg:p-10">
        <Link href="/" className="w-fit">
          <Brand onTape />
        </Link>
        <div className="my-auto hidden max-w-md lg:block">
          <p className="font-display text-5xl leading-none font-black [word-spacing:0.08em] text-balance font-stretch-[80%]">Stop paying for parcels that come back.</p>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p) => (
              <li key={p} className="flex gap-3">
                <Check className="mt-0.5 size-5 shrink-0" aria-hidden />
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
