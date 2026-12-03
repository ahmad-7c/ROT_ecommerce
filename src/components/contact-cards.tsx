import { Bug, Lightbulb, Mail, MessageCircle, Phone, UserRound } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { CONTACT, mailto, whatsappContact } from '@/lib/ui/contact';

const REQUESTS = [
  {
    id: 'issue',
    icon: Bug,
    title: 'Report an issue',
    text: 'Something broken or confusing? Tell us what you did and what you saw. A screenshot helps, but hide customer details first.',
    button: 'Report by email',
    subject: 'RTO Guard: issue report',
    body: 'What I was doing:\n\nWhat happened:\n\nError ID, if one was shown:\n\nPhone or computer:\n',
    wa: 'Assalam o Alaikum, I want to report an issue in RTO Guard: ',
  },
  {
    id: 'feature',
    icon: Lightbulb,
    title: 'Request a feature or update',
    text: 'Missing something your brand needs? Tell us the problem it would solve for you.',
    button: 'Request by email',
    subject: 'RTO Guard: feature request',
    body: 'What I would like:\n\nHow it would help my store:\n',
    wa: 'Assalam o Alaikum, I would like a new feature in RTO Guard: ',
  },
];

const DIRECT = [
  { icon: Mail, label: 'Email', value: CONTACT.email, href: mailto('RTO Guard: question') },
  { icon: Phone, label: 'Phone', value: CONTACT.phoneLabel, href: `tel:${CONTACT.phone}` },
  { icon: UserRound, label: 'LinkedIn', value: 'Ahmed Ali', href: CONTACT.linkedin },
];

export function ContactCards() {
  return (
    <div className="mt-8 space-y-5">
      <ul className="grid gap-x-6 rounded-2xl border bg-card px-5 py-2 sm:grid-cols-3">
        {DIRECT.map(({ icon: Icon, label, value, href }) => (
          <li key={label}>
            <a href={href} {...(href.startsWith('https') ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="group flex items-center gap-3 py-3">
              <Icon className="size-5 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm text-muted-foreground">{label}</span>
                <span className="block text-sm font-medium break-all underline-offset-4 group-hover:underline">{value}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <div className="grid gap-5 md:grid-cols-2">
        {REQUESTS.map(({ id, icon: Icon, title, text, button, subject, body, wa }) => (
          <section key={id} id={id} className="flex scroll-mt-6 flex-col rounded-2xl border bg-card p-5">
            <Icon className="size-6 text-primary" aria-hidden />
            <h3 className="mt-3 text-lg font-semibold">{title}</h3>
            <p className="mt-1 mb-5 text-muted-foreground">{text}</p>
            <div className="mt-auto flex flex-wrap gap-2">
              <a href={mailto(subject, body)} className={buttonVariants()}>
                <Mail aria-hidden /> {button}
              </a>
              <a href={whatsappContact(wa)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'outline' })}>
                <MessageCircle aria-hidden /> WhatsApp
              </a>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
