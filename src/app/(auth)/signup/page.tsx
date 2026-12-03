import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { signupAction } from '../actions';
import { AuthForm } from '../auth-form';

export const metadata: Metadata = { title: 'Create a store' };

export default async function SignupPage() {
  if (await getSession()) redirect('/dashboard');
  return (
    <main className="mx-auto flex w-full max-w-md flex-col justify-center p-6">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Create your store</h1>
      <div className="flex flex-col gap-6">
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
      </div>
    </main>
  );
}
