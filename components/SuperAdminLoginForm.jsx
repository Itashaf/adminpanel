'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FiMail, FiLock, FiEye, FiEyeOff, FiShield, FiArrowRight, FiUser } from 'react-icons/fi';
import Button from './Button';
import Input from './Input';
import Form from './Form';
import { loginSchema } from '@/lib/schemas';
import { superAdminLoginAction, superAdminMfaAction } from '@/app/actions/auth';

// Second step: the 6-digit code from the authenticator app, or one of the saved recovery codes.
function MfaCodeStep({ onBack }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    // On success the action redirect()s, so this only returns for an error.
    const result = await superAdminMfaAction({ code });
    setIsSubmitting(false);
    if (result?.expired) return onBack();
    if (result?.error) setError(result.error);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-gray-600">Open your authenticator app and enter the 6-digit code for SchoolApp 360. You can also use a recovery code.</p>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <Input
        type="text"
        inputMode="text"
        placeholder="123456"
        icon={<FiShield />}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        autoComplete="one-time-code"
        autoFocus
      />
      <Button type="submit" label={isSubmitting ? 'Verifying...' : 'Verify'} icon={<FiArrowRight className="w-4 h-4" />} fullWidth disabled={isSubmitting || !code.trim()} />
      <button type="button" onClick={onBack} className="text-sm text-indigo-600 hover:underline cursor-pointer">
        Back to sign in
      </button>
    </form>
  );
}

export default function SuperAdminLoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  // After a right password on an account with two-step verification on, ask for the code.
  const [needsCode, setNeedsCode] = useState(false);
  // See components/LoginForm.jsx for why this exists — stops the button
  // from firing more requests the server-side rate limiter will just reject.
  const [lockedUntil, setLockedUntil] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!lockedUntil) return;
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lockedUntil]);

  const isLocked = lockedUntil > Date.now();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema) });

  // superAdminLoginAction redirect()s itself on success (see
  // app/actions/auth.js) — a client-side router.push() right after would
  // risk hitting a stale entry in Next's Router Cache. So this only ever
  // returns normally for the `{ error }` (bad credentials) case.
  const onSubmit = async (data) => {
    if (isLocked) return;
    setFormError('');
    const result = await superAdminLoginAction(data);
    if (result.mfaRequired) {
      setNeedsCode(true);
      return;
    }
    if (result.error) {
      setFormError(result.error);
      if (result.retryAfterSeconds) setLockedUntil(Date.now() + result.retryAfterSeconds * 1000);
    }
  };

  return (
    <div className="w-full lg:flex-1 min-w-0 h-full overflow-y-auto bg-white sm:flex sm:items-center sm:justify-center sm:px-20 sm:py-8 relative z-10 lg:-ml-12 lg:rounded-tl-[48px] lg:rounded-bl-[48px] lg:shadow-2xl">
      {/* Mobile-only light-purple header band — same "stacked" pattern as
          LoginForm.jsx. Hidden at sm: and up, where the split-screen
          layout (LoginLeftPanel) already carries the brand. */}
      <div className="sm:hidden bg-violet-100 rounded-b-[32px] pt-12 pb-9 px-6 text-center">
        <Image src="/images/logo_schoolapp360.png" alt="SchoolApp 360" width={220} height={76} priority className="mx-auto h-auto w-[220px]" />
        <p className="text-xs text-indigo-700/70 mt-1">Smart School Management</p>
      </div>

      <div className="w-full px-6 py-6 sm:max-w-2xl sm:px-0 sm:py-0">
        <div className="mb-6">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 rounded-full px-3 py-1 mb-4">
            <FiShield className="w-3.5 h-3.5" />
            Super Admin
          </span>
          <h1 className="text-2xl sm:text-4xl font-bold text-gray-900">Platform sign in</h1>
          <p className="text-sm sm:text-base text-gray-500 mt-1 sm:mt-2">Manage every school on the platform from one place.</p>
        </div>

        {needsCode ? (
          <MfaCodeStep onBack={() => setNeedsCode(false)} />
        ) : (
        <Form onSubmit={handleSubmit(onSubmit)}>
          {formError && <p className="text-sm text-red-500">{formError}</p>}

          <div>
            <label className="block text-base font-medium text-gray-700 mb-2">Email</label>
            <Input
              type="text"
              inputMode="email"
              placeholder="Enter your email"
              icon={<FiMail />}
              error={errors.email?.message}
              {...register('email')}
              autoComplete="new-password"
            />
          </div>

          <div>
            <label className="block text-base font-medium text-gray-700 mb-2">Password</label>
            <Input
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              icon={<FiLock />}
              error={errors.password?.message}
              {...register('password')}
              autoComplete="new-password"
              endAdornment={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="pointer-events-auto cursor-pointer"
                >
                  {showPassword ? <FiEye /> : <FiEyeOff />}
                </button>
              }
            />
          </div>

          <Button
            type="submit"
            label={
              isLocked
                ? `Try again in ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`
                : isSubmitting
                  ? 'Signing in...'
                  : 'Sign In'
            }
            icon={<FiArrowRight className="w-4 h-4" />}
            fullWidth
            disabled={isSubmitting || isLocked}
          />
        </Form>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 mt-6 pt-4 border-t border-gray-100 text-sm text-gray-600">
          <span className="flex items-center gap-2">
            <FiUser className="w-4 h-4 text-indigo-500 shrink-0" />
            Signing in as a school admin?
          </span>
          <Link href="/login" className="inline-flex items-center gap-1 text-indigo-600 font-medium hover:underline cursor-pointer">
            Go to School Sign In
            <FiArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
