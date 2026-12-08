import { LoginForm } from '@/components/forms/login-form';

export const metadata = { title: 'Sign in' };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string | string[]; error?: string | string[] };
}) {
  const next = first(searchParams.next);
  const error = first(searchParams.error);

  return (
    <>
      {error ? (
        <p
          role="alert"
          className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
        >
          {error.slice(0, 300)}
        </p>
      ) : null}
      <LoginForm next={next} />
    </>
  );
}
