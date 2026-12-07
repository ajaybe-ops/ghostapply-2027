import { LoginForm } from '@/components/forms/login-form';

export const metadata = { title: 'Sign in' };

export default function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string; error?: string };
}) {
  return (
    <>
      {searchParams.error ? (
        <p className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {searchParams.error}
        </p>
      ) : null}
      <LoginForm next={searchParams.next} />
    </>
  );
}
