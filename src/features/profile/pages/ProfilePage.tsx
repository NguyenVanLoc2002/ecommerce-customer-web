import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CircleCheck } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';

import { routes } from '@/constants/routes';
import { BirthDateField } from '@/features/profile/components/BirthDateField';
import { EmailVerification } from '@/features/profile/components/EmailVerification';
import { useProfile, useUpdateProfile } from '@/features/profile/hooks/useProfile';
import { profileSchema, type ProfileSchemaInput } from '@/features/profile/services/profileSchemas';
import { ErrorCard } from '@/shared/components/feedback/ErrorCard';
import { EmptyState } from '@/shared/components/feedback/EmptyState';
import { LoadingOverlay } from '@/shared/components/feedback/LoadingOverlay';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { MembershipSummary } from '@/shared/components/account/MembershipSummary';
import { AccountWorkspace } from '@/shared/components/layout/AccountWorkspace';
import { PageSEO } from '@/shared/components/seo/PageSEO';
import { useUnsavedChangesPrompt } from '@/shared/hooks/useUnsavedChangesPrompt';
import type { ServiceError } from '@/shared/lib/serviceError';
import { useUiStore } from '@/shared/stores/uiStore';
import { GENDERS } from '@/shared/types/profile.types';

const genderOptions = [
  { value: GENDERS.FEMALE, label: 'Nữ' },
  { value: GENDERS.MALE, label: 'Nam' },
  { value: GENDERS.OTHER, label: 'Khác' },
  { value: '', label: 'Không chọn' },
];

const profileDefaults: ProfileSchemaInput = {
  firstName: '',
  lastName: '',
  phoneNumber: '',
  gender: '',
  birthDate: '',
};

export const ProfilePage = () => {
  const addToast = useUiStore((state) => state.addToast);
  const profileQuery = useProfile();
  const updateProfile = useUpdateProfile();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    formState: { dirtyFields, errors, isDirty, isSubmitting },
    handleSubmit,
    register,
    reset,
    setError,
  } = useForm<ProfileSchemaInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: profileDefaults,
  });

  useUnsavedChangesPrompt(isDirty || Object.keys(dirtyFields).length > 0);

  useEffect(() => {
    if (!profileQuery.data) {
      return;
    }

    reset({
      firstName: profileQuery.data.firstName,
      lastName: profileQuery.data.lastName,
      phoneNumber: profileQuery.data.phoneNumber,
      gender: profileQuery.data.gender ?? '',
      birthDate: profileQuery.data.birthDate ?? '',
    }, { keepDirtyValues: true });
  }, [profileQuery.data, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      const profile = await updateProfile.mutateAsync({
        firstName: values.firstName,
        lastName: values.lastName,
        phoneNumber: values.phoneNumber,
        gender: values.gender || undefined,
        birthDate: values.birthDate || undefined,
      });

      reset({
        firstName: profile.firstName,
        lastName: profile.lastName,
        phoneNumber: profile.phoneNumber,
        gender: profile.gender ?? '',
        birthDate: profile.birthDate ?? '',
      });

      addToast({
        tone: 'success',
        title: 'Đã cập nhật hồ sơ',
        description: 'Thông tin cá nhân của bạn đã được lưu.',
      });
    } catch (error) {
      const serviceError = error as ServiceError;
      if (serviceError.fieldErrors) {
        Object.entries(serviceError.fieldErrors).forEach(([field, message]) => {
          setError(field as keyof ProfileSchemaInput, { message });
        });
      }

      setFormError(serviceError.message);
    }
  });

  const profile = profileQuery.data;

  return (
    <>
      <PageSEO description="Quản lý thông tin cá nhân và liên hệ tại Fashion Shop." noIndex path={routes.profile} title="Hồ sơ cá nhân" />
      <AccountWorkspace
        accountOwner={profile}
        description="Quản lý thông tin cá nhân và liên hệ của bạn tại Fashion Shop."
        eyebrow="Tài khoản khách hàng"
        title="Hồ sơ cá nhân"
      >
        {profileQuery.isLoading ? <LoadingOverlay className="min-h-[320px] border-border bg-surface" inline label="Đang tải hồ sơ…" /> : null}
        {profileQuery.isError ? (
          <ErrorCard
            action={<Button onClick={() => void profileQuery.refetch()}>Thử lại</Button>}
            description="Vui lòng thử tải lại thông tin tài khoản."
            title="Không thể tải hồ sơ"
          />
        ) : null}
        {!profileQuery.isLoading && !profileQuery.isError && !profile ? (
          <EmptyState description="Đăng nhập lại để tải thông tin tài khoản." title="Không tìm thấy hồ sơ" />
        ) : null}
        {profile?.membership && !profileQuery.isError ? (
          <div className="mb-5 rounded-card border border-border bg-surface p-5 lg:hidden">
            <MembershipSummary membership={profile.membership} />
          </div>
        ) : null}
        {profile && !profileQuery.isError ? (
          <form aria-busy={isSubmitting} className="rounded-card border border-border bg-surface p-5 sm:p-8 lg:border-transparent" onSubmit={onSubmit}>
            <h2 className="mb-5 text-lg font-semibold lg:sr-only">Thông tin tài khoản</h2>
            <fieldset className="grid min-w-0 gap-x-6 gap-y-5 sm:grid-cols-2" disabled={isSubmitting}>
              <Input aria-required="true" autoComplete="family-name" error={errors.lastName?.message} label="Họ" variant="account" {...register('lastName')} />
              <Input aria-required="true" autoComplete="given-name" error={errors.firstName?.message} label="Tên" variant="account" {...register('firstName')} />
              <Input
                aria-describedby={profile.emailVerified ? 'profile-email-verified' : undefined}
                hint="Dùng để nhận thông tin về tài khoản và đơn hàng."
                label="Địa chỉ email"
                labelDetail={(
                  <span aria-live="polite" id="profile-email-verified">
                    {profile.emailVerified ? (
                      <Badge className="gap-1">
                        <CircleCheck aria-hidden="true" className="size-3" />Email đã xác thực
                      </Badge>
                    ) : null}
                  </span>
                )}
                readOnly
                type="email"
                value={profile.email}
                variant="account"
              />
              <Input aria-required="true" autoComplete="tel" error={errors.phoneNumber?.message} hint="Dùng để liên hệ khi giao hàng." label="Số điện thoại" type="tel" variant="account" {...register('phoneNumber')} />
              <fieldset className="min-w-0 max-w-md sm:col-span-2">
                <legend className="mb-2 text-sm font-medium lg:text-xs lg:font-semibold lg:uppercase lg:tracking-wide">Giới tính</legend>
                <div className="grid grid-cols-2 gap-1 rounded-input bg-surface-muted p-1 sm:grid-cols-4">
                  {genderOptions.map(({ value, label }) => (
                    <label className="cursor-pointer" key={value}>
                      <input className="peer sr-only" type="radio" value={value} {...register('gender')} />
                      <span className="flex min-h-11 items-center justify-center rounded-button px-2 text-sm text-text-secondary peer-checked:bg-surface peer-checked:font-medium peer-checked:text-brand-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-primary">
                        {label}
                      </span>
                    </label>
                  ))}
                </div>
                {errors.gender ? <p className="mt-2 text-sm text-danger" role="alert">{errors.gender.message}</p> : null}
              </fieldset>
              <Controller
                control={control}
                name="birthDate"
                render={({ field, fieldState }) => (
                  <BirthDateField
                    error={fieldState.error?.message}
                    fieldRef={field.ref}
                    onBlur={field.onBlur}
                    onChange={field.onChange}
                    value={field.value}
                  />
                )}
              />
            </fieldset>
            {formError ? <p className="mt-6 text-sm text-danger" role="alert">{formError}</p> : null}
            <div className="mt-8 flex flex-wrap gap-3">
              <Button className="account-primary-action" disabled={!isDirty} loading={isSubmitting} type="submit">Lưu thay đổi</Button>
              <Button
                className="account-secondary-action"
                disabled={!isDirty || isSubmitting}
                onClick={() => {
                  reset();
                  setFormError(null);
                }}
                variant="secondary"
              >
                Hủy thao tác
              </Button>
            </div>
          </form>
        ) : null}
        {profile && profile.emailVerified === false && !profileQuery.isError ? (
          <div className="mt-5">
            <EmailVerification email={profile.email} key={profile.email} />
          </div>
        ) : null}
      </AccountWorkspace>
    </>
  );
};

export default ProfilePage;
