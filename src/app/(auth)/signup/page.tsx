import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getSession } from '@/lib/auth/session';
import { signupAction } from '../actions';
import { AuthForm } from '../auth-form';

export const metadata: Metadata = { title: 'Create a store' };

export default async function SignupPage() {
  if (await getSession()) redirect('/dashboard');
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center p-6">
      <Card>
        <CardHeader>
          <CardTitle>Create your store</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <AuthForm
            action={signupAction}
            submitLabel="Create store"
            fields={[
              { name: 'storeName', label: 'Store name', type: 'text', autoComplete: 'organization', hint: 'Customers see this name.' },
              { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
              { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', hint: 'At least 10 characters.' },
            ]}
          />
          <p className="text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link href="/login" className="underline">
              Log in
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
