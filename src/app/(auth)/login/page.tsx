import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getSession } from '@/lib/auth/session';
import { loginAction } from '../actions';
import { AuthForm } from '../auth-form';

export const metadata: Metadata = { title: 'Log in' };

export default async function LoginPage() {
  if (await getSession()) redirect('/dashboard');
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center p-6">
      <Card>
        <CardHeader>
          <CardTitle>Log in to RTO Guard</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <AuthForm
            action={loginAction}
            submitLabel="Log in"
            fields={[
              { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
              { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
            ]}
          />
          <p className="text-sm text-muted-foreground">
            New here?{' '}
            <Link href="/signup" className="underline">
              Create a store
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
