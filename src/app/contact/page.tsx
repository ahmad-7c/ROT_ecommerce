import type { Metadata } from 'next';
import { ContactCards } from '@/components/contact-cards';
import { SiteShell } from '@/components/site-shell';

export const metadata: Metadata = { title: 'Contact us' };

export default function ContactPage() {
  return (
    <SiteShell>
      <h1 className="text-3xl font-semibold tracking-tight">Contact us</h1>
      <p className="mt-2 text-muted-foreground">Ask a question, report a problem, or tell us what to build next.</p>
      <ContactCards />
    </SiteShell>
  );
}
