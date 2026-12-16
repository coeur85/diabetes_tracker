import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { getSupabase } from '../../lib/supabase';
import { toUserMessage } from '../../lib/errors';
import { useSession } from './useSession';

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email').pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Enter your password'),
});

type LoginValues = z.infer<typeof loginSchema>;

/** Route to return to after login; only same-app absolute paths are honoured. */
function redirectTarget(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { session } = useSession();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const target = redirectTarget(location.state);

  if (session) return <Navigate to={target} replace />;

  const onSubmit = async (values: LoginValues) => {
    setFormError(null);
    try {
      const { error } = await getSupabase().auth.signInWithPassword(values);
      if (error) {
        setFormError(toUserMessage(error));
        return;
      }
      await navigate(target, { replace: true });
    } catch (error) {
      setFormError(toUserMessage(error));
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <h1 className="text-[28px] font-bold">Log in</h1>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <Field
          label="Email"
          type="email"
          autoComplete="username"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {formError ? (
          <p role="alert" className="text-[17px] font-medium text-error">
            {formError}
          </p>
        ) : null}
        <Button type="submit" loading={isSubmitting}>
          {isSubmitting ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
    </main>
  );
}
