import * as React from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, UserPlus, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { registerSchema, type RegisterInput } from '@/lib/schemas/auth';
import { useAuth } from './AuthContext';
import { AuthShell } from './AuthShell';

export function RegisterPage() {
  const { user, signUp, isConfigured } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [awaitingConfirmation, setAwaitingConfirmation] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      displayName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = async (values: RegisterInput) => {
    setFormError(null);
    const { error, needsEmailConfirmation } = await signUp(
      values.displayName,
      values.email,
      values.password
    );
    if (error) {
      setFormError(error);
      toast.error('Registration failed', { description: error });
      return;
    }
    if (needsEmailConfirmation) {
      setAwaitingConfirmation(true);
      toast.success('Verification email sent');
      return;
    }
    toast.success('Account created');
    navigate('/dashboard', { replace: true });
  };

  return (
    <AuthShell
      title="Create your workspace"
      subtitle="Start tracking your 2027 goals, execution, and learning."
      footer={
        <span>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </span>
      }
    >
      {awaitingConfirmation ? (
        <div className="flex flex-col items-center space-y-3 py-2 text-center">
          <CheckCircle2 className="h-8 w-8 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">
            Check your inbox
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            We sent a confirmation link to activate your account. Open the link
            to sign in to MEHANA OS.
          </p>
          <Button asChild variant="outline" size="sm" className="mt-2">
            <Link to="/login">Back to sign in</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="reg-name">Display name</Label>
            <Input
              id="reg-name"
              placeholder="Your name"
              autoComplete="name"
              aria-invalid={Boolean(errors.displayName)}
              {...register('displayName')}
            />
            {errors.displayName ? (
              <p className="text-[11px] text-destructive">
                {errors.displayName.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-email">Email</Label>
            <Input
              id="reg-email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              {...register('email')}
            />
            {errors.email ? (
              <p className="text-[11px] text-destructive">{errors.email.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-password">Password</Label>
            <Input
              id="reg-password"
              type="password"
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
            />
            {errors.password ? (
              <p className="text-[11px] text-destructive">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-confirm">Confirm password</Label>
            <Input
              id="reg-confirm"
              type="password"
              placeholder="Repeat password"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              {...register('confirmPassword')}
            />
            {errors.confirmPassword ? (
              <p className="text-[11px] text-destructive">
                {errors.confirmPassword.message}
              </p>
            ) : null}
          </div>

          {formError ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {formError}
            </div>
          ) : null}

          <Button
            type="submit"
            className="w-full"
            disabled={isSubmitting || !isConfigured}
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            Create account
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
