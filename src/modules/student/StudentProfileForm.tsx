import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';

import {
  FormActions,
  FormAlert,
  FormField,
  FormSection,
  FormSelect,
  FormTextarea,
  useUnsavedChanges,
} from '../../components/forms';
import { PortalConfirmDialog } from '../../components/portal/PortalConfirmDialog';

export type StudentProfileFormValues = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  gender: string;
  county: string;
  address: string;
  emergencyContact: string;
};

export type StudentProfileErrors = Partial<Record<keyof StudentProfileFormValues, string>>;

const EMPTY_PROFILE: StudentProfileFormValues = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  gender: '',
  county: '',
  address: '',
  emergencyContact: '',
};

export function validateStudentProfile(profile: StudentProfileFormValues): StudentProfileErrors {
  const nextErrors: StudentProfileErrors = {};

  if (!profile.firstName.trim()) {
    nextErrors.firstName = 'Enter your first name.';
  }

  if (!profile.lastName.trim()) {
    nextErrors.lastName = 'Enter your last name.';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) {
    nextErrors.email = 'Enter a valid email address.';
  }

  if (!/^[0-9+\s()-]{9,16}$/.test(profile.phone.trim())) {
    nextErrors.phone = 'Enter a valid telephone number.';
  }

  if (!profile.county) {
    nextErrors.county = 'Select your county.';
  }

  if (!profile.emergencyContact.trim()) {
    nextErrors.emergencyContact = 'Enter an emergency contact.';
  }

  return nextErrors;
}

export type StudentProfileFormProps = {
  initialValue?: Partial<StudentProfileFormValues>;
  /** Must call an authenticated backend API endpoint; never persist solely in browser storage. */
  onSave: (profile: StudentProfileFormValues) => Promise<void>;
  onCancel?: () => void;
  confirmBeforeSave?: boolean;
  title?: string;
  description?: string;
};

const GENDER_OPTIONS = [
  { label: 'Male', value: 'MALE' },
  { label: 'Female', value: 'FEMALE' },
  { label: 'Prefer not to say', value: 'UNDISCLOSED' },
] as const;

const COUNTY_OPTIONS = [
  { label: 'Kajiado', value: 'KAJIADO' },
  { label: 'Nairobi', value: 'NAIROBI' },
  { label: 'Machakos', value: 'MACHAKOS' },
  { label: 'Makueni', value: 'MAKUENI' },
  { label: 'Kiambu', value: 'KIAMBU' },
  { label: 'Nakuru', value: 'NAKURU' },
  { label: 'Mombasa', value: 'MOMBASA' },
  { label: 'Kisumu', value: 'KISUMU' },
  { label: 'Other', value: 'OTHER' },
] as const;

export function StudentProfileForm({
  initialValue,
  onSave,
  onCancel,
  confirmBeforeSave = false,
  title = 'My Profile',
  description = 'Manage your personal and contact information.',
}: StudentProfileFormProps) {
  const baseline = useMemo<StudentProfileFormValues>(
    () => ({
      ...EMPTY_PROFILE,
      ...initialValue,
    }),
    [initialValue]
  );

  const [profile, setProfile] = useState<StudentProfileFormValues>(baseline);
  const [savedSnapshot, setSavedSnapshot] = useState<StudentProfileFormValues>(baseline);
  const [errors, setErrors] = useState<StudentProfileErrors>({});
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const isDirty = (Object.keys(EMPTY_PROFILE) as Array<keyof StudentProfileFormValues>).some(
    (key) => profile[key] !== savedSnapshot[key]
  );

  useUnsavedChanges(isDirty && !saving);

  function updateField(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    const { name, value } = event.target;
    const fieldName = name as keyof StudentProfileFormValues;

    setProfile((current) => ({
      ...current,
      [fieldName]: value,
    }));

    setErrors((current) => (current[fieldName] ? { ...current, [fieldName]: undefined } : current));
  }

  async function commitSave() {
    setConfirmOpen(false);
    setSaving(true);
    setNotice(null);

    const trimmed: StudentProfileFormValues = {
      firstName: profile.firstName.trim(),
      lastName: profile.lastName.trim(),
      email: profile.email.trim(),
      phone: profile.phone.trim(),
      gender: profile.gender,
      county: profile.county,
      address: profile.address.trim(),
      emergencyContact: profile.emergencyContact.trim(),
    };

    try {
      await onSave(trimmed);
      setProfile(trimmed);
      setSavedSnapshot(trimmed);
      setNotice({
        type: 'success',
        message: 'Your profile has been submitted successfully.',
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message:
          err instanceof Error && err.message
            ? err.message
            : 'Your profile could not be saved. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    const nextErrors = validateStudentProfile(profile);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setNotice({
        type: 'error',
        message: 'Please correct the highlighted fields.',
      });
      return;
    }

    if (confirmBeforeSave) {
      setConfirmOpen(true);
      return;
    }

    void commitSave();
  }

  return (
    <>
      <form className="w-full min-w-0 space-y-5" onSubmit={handleSubmit} noValidate>
        <header className="space-y-1">
          <h2 className="font-display text-xl font-bold tracking-tight text-[var(--ht-text)]">
            {title}
          </h2>
          <p className="text-sm text-[var(--ht-text-muted)]">{description}</p>
        </header>

        {notice && (
          <FormAlert
            type={notice.type}
            title={
              notice.type === 'success'
                ? 'Submission successful'
                : 'Please review your information'
            }
            message={notice.message}
            onClose={() => setNotice(null)}
          />
        )}

        <FormSection
          title="Personal information"
          description="Enter your names as they appear in your official records."
        >
          <FormField
            id="student-firstName"
            name="firstName"
            label="First name"
            value={profile.firstName}
            onChange={updateField}
            required
            disabled={saving}
            error={errors.firstName}
            autoComplete="given-name"
          />

          <FormField
            id="student-lastName"
            name="lastName"
            label="Last name"
            value={profile.lastName}
            onChange={updateField}
            required
            disabled={saving}
            error={errors.lastName}
            autoComplete="family-name"
          />

          <FormSelect
            id="student-gender"
            name="gender"
            label="Gender"
            value={profile.gender}
            onChange={updateField}
            disabled={saving}
            options={GENDER_OPTIONS}
          />

          <FormField
            id="student-email"
            name="email"
            label="Email address"
            type="email"
            value={profile.email}
            onChange={updateField}
            required
            disabled={saving}
            error={errors.email}
            autoComplete="email"
          />
        </FormSection>

        <FormSection
          title="Contact information"
          description="Provide current contact details."
        >
          <FormField
            id="student-phone"
            name="phone"
            label="Telephone number"
            type="tel"
            value={profile.phone}
            onChange={updateField}
            required
            disabled={saving}
            error={errors.phone}
            placeholder="+254 7XX XXX XXX"
            autoComplete="tel"
          />

          <FormSelect
            id="student-county"
            name="county"
            label="County"
            value={profile.county}
            onChange={updateField}
            required
            disabled={saving}
            error={errors.county}
            options={COUNTY_OPTIONS}
          />

          <FormField
            id="student-emergencyContact"
            name="emergencyContact"
            label="Emergency contact"
            value={profile.emergencyContact}
            onChange={updateField}
            required
            disabled={saving}
            error={errors.emergencyContact}
            placeholder="Name and telephone number"
          />

          <FormTextarea
            id="student-address"
            name="address"
            label="Postal or residential address"
            value={profile.address}
            onChange={updateField}
            disabled={saving}
            placeholder="Enter your address"
            rows={3}
            maxLength={300}
          />
        </FormSection>

        <FormActions onCancel={onCancel} submitLabel="Save profile" loading={saving} />
      </form>

      <PortalConfirmDialog
        open={confirmOpen}
        title="Confirm profile update"
        message="Submit these updated personal and contact details to HIGHTECH COLLEGE?"
        confirmLabel="Submit update"
        cancelLabel="Keep editing"
        busy={saving}
        onConfirm={() => void commitSave()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}

export default StudentProfileForm;
