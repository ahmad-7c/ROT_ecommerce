import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'RTO Guard', template: '%s · RTO Guard' },
  description: 'COD order confirmation and return-risk triage for Pakistani e-commerce sellers.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

// System fonts only: no font download, keeps the customer page light.
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
