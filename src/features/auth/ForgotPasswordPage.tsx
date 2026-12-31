import * as React from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, MailCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from '@/lib/schemas/auth';
import { useAuth } from './AuthContext';
import { AuthShell } from './AuthShell';

export function ForgotPasswordPage() {
  const { sendPasswordReset, isConfigured } = useAuth();
  const [sent, setSent] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    setFormError(null);
    const { error } = await sendPasswordReset(values.email);
    if (error) {
      setFormError(error);
      toast.error('Reset request failed', { description: error });
      return;
    }
    setSent(true);
    toast.success('Reset link sent');
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We will send a secure recovery link to your email."
      footer={
        <Link to="/login" className="font-medium text-primary hover:underline">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="flex flex-col items-center space-y-3 py-2 text-center">
          <MailCheck className="h-8 w-8 text-primary" />
          <p className="text-xs text-muted-foreground leading-relaxed">
            If an account exists for that email, a password recovery link has
            been sent.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="fp-email">Account email</Label>
            <Input
              id="fp-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={Boolean(errors.email)}
              {...register('email')}
            />
            {errors.email ? (
              <p className="text-[11px] text-destructive">{errors.email.message}</p>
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
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Send recovery link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
