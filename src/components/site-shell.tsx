import Link from 'next/link';
import { Brand } from '@/components/brand';
import { display } from '@/lib/ui/fonts';

/** Header and footer shared by the public text pages (privacy, contact). */
export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${display.variable} flex flex-1 flex-col bg-card font-display`}>
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 lg:px-8">
          <Link href="/" aria-label="RTO Guard home" className="text-white">
            <Brand />
          </Link>
          <Link href="/dashboard" className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-sidebar-accent">
            Open dashboard
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 lg:px-8">{children}</main>
      <SiteFooter />
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t py-6 text-sm text-muted-foreground">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 lg:px-8">
        <span>RTO Guard · COD confirmation for Pakistani sellers</span>
        <HelpLinks />
      </div>
    </footer>
  );
}

export function HelpLinks() {
  return (
    <nav aria-label="Help" className="flex flex-wrap gap-x-5 gap-y-2">
      <Link href="/contact" className="underline-offset-4 hover:underline">
        Contact us
      </Link>
      <Link href="/contact#issue" className="underline-offset-4 hover:underline">
        Report an issue
      </Link>
      <Link href="/contact#feature" className="underline-offset-4 hover:underline">
        Request a feature
      </Link>
      <Link href="/privacy" className="underline-offset-4 hover:underline">
        Privacy
      </Link>
    </nav>
  );
}
