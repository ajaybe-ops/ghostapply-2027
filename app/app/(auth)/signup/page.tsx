import { SignupForm } from '@/components/forms/signup-form';

export const metadata = {
  title: 'Create account',
  robots: { index: true, follow: true },
  alternates: { canonical: '/signup' },
};

export default function SignupPage() {
  return <SignupForm />;
}
