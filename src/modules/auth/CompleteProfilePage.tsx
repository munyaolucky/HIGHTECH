import React, { useState } from 'react';
import { ArrowLeft, LogOut } from 'lucide-react';
import { completeProfileRequest } from '../../auth/auth-api';
import { getUserDashboardPath } from '../../auth/auth-utils';
import { useAuth } from '../../auth/useAuth';
import {
  FormActions,
  FormAlert,
  FormField,
  useUnsavedChanges,
} from '../../components/forms';
import {
  COLLEGE_LOGO_ALT,
  COLLEGE_LOGO_HEIGHT,
  COLLEGE_LOGO_SRC,
  COLLEGE_LOGO_WIDTH,
} from '../../config/branding';

export function CompleteProfilePage({
  onNavigate,
  onNavigateHome,
}: {
  onNavigate: (destination: string) => void;
  onNavigateHome: () => void;
}) {
  const { user, refreshSession, signOut } = useAuth();

  const initialName = user?.fullName ?? '';
  const [fullName, setFullName] = useState(initialName);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [address, setAddress] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    phoneNumber?: string;
    address?: string;
  }>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isDirty =
    fullName.trim() !== initialName.trim() ||
    phoneNumber.trim().length > 0 ||
    address.trim().length > 0;

  useUnsavedChanges(isDirty && !submitting);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError('');

    const nextErrors: typeof fieldErrors = {};
    if (!fullName.trim()) {
      nextErrors.fullName = 'Enter your official full name.';
    }
    if (!/^[0-9+\s()-]{9,16}$/.test(phoneNumber.trim())) {
      nextErrors.phoneNumber = 'Enter an active mobile phone number.';
    }
    if (!address.trim()) {
      nextErrors.address = 'Enter your residential or postal address.';
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setError('Please correct the highlighted fields.');
      return;
    }

    setSubmitting(true);
    try {
      await completeProfileRequest({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        address: address.trim(),
      });
      const updatedUser = await refreshSession();
      onNavigate(getUserDashboardPath(updatedUser));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile details.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--ht-bg)] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onNavigateHome}
            className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] cursor-pointer"
          >
            <ArrowLeft size={14} aria-hidden="true" /> College Website
          </button>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              onNavigate('/portal/login');
            }}
            className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ht-danger)] hover:underline cursor-pointer"
          >
            <LogOut size={14} aria-hidden="true" /> Sign out
          </button>
        </div>

        <section
          className="rounded-2xl border border-[var(--ht-border)] bg-[var(--ht-surface)] shadow-sm overflow-hidden"
          aria-labelledby="complete-profile-heading"
        >
          <div className="bg-[#102D50] px-6 py-5 text-white border-b border-white/15">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center rounded-xl bg-white px-2 py-1.5 shadow-sm shrink-0">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt={COLLEGE_LOGO_ALT}
                  width={COLLEGE_LOGO_WIDTH}
                  height={COLLEGE_LOGO_HEIGHT}
                  referrerPolicy="no-referrer"
                  className="h-9 w-auto max-w-[60px] object-contain"
                  decoding="async"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#F5EBDD]">HIGHTECH COLLEGE Onboarding</p>
                <h1 id="complete-profile-heading" className="text-lg font-extrabold tracking-tight">
                  Complete Your Profile
                </h1>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <p className="text-xs text-[var(--ht-text-muted)] leading-relaxed">
              Confirm your contact details so HIGHTECH COLLEGE can issue verified academic notices,
              MFA recovery alerts, and portal services.
            </p>

            {error && (
              <FormAlert
                type="error"
                title="Unable to save profile"
                message={error}
                onClose={() => setError('')}
              />
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <FormField
                id="prof-fullname"
                name="fullName"
                label="Official Full Name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                }}
                disabled={submitting}
                required
                autoComplete="name"
                error={fieldErrors.fullName}
              />

              <FormField
                id="prof-phone"
                name="phoneNumber"
                label="Verified Mobile Phone"
                type="tel"
                value={phoneNumber}
                onChange={(e) => {
                  setPhoneNumber(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, phoneNumber: undefined }));
                }}
                disabled={submitting}
                required
                placeholder="+254 7XX XXX XXX"
                autoComplete="tel"
                error={fieldErrors.phoneNumber}
              />

              <FormField
                id="prof-address"
                name="address"
                label="Residential / Postal Address"
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, address: undefined }));
                }}
                disabled={submitting}
                required
                placeholder="Town / City / P.O. Box"
                autoComplete="street-address"
                error={fieldErrors.address}
              />

              <FormActions
                submitLabel="Save & Continue to Portal"
                loadingLabel="Saving Profile..."
                loading={submitting}
                className="sm:justify-stretch [&>button]:w-full"
              />
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}

export default CompleteProfilePage;
