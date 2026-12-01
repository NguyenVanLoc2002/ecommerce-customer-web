import { useCallback, useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, House, MapPin, Trash2 } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { routePaths, routes } from '@/constants/routes';
import { useAddressCatalog } from '@/features/profile/hooks/useAddressCatalog';
import { DeleteAddressDialog } from '@/features/profile/components/DeleteAddressDialog';
import { addressSchema, type AddressSchemaInput } from '@/features/profile/services/addressSchemas';
import { addressTypeLabels } from '@/features/profile/services/addressTypeLabels';
import { EmptyState } from '@/shared/components/feedback/EmptyState';
import { ErrorCard } from '@/shared/components/feedback/ErrorCard';
import { LoadingOverlay } from '@/shared/components/feedback/LoadingOverlay';
import { AccountWorkspace } from '@/shared/components/layout/AccountWorkspace';
import { PageSEO } from '@/shared/components/seo/PageSEO';
import { Button } from '@/shared/components/ui/Button';
import { buttonStyles } from '@/shared/components/ui/buttonStyles';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { useAddress, useCreateAddress, useUpdateAddress } from '@/shared/hooks/useAddresses';
import { useUnsavedChangesPrompt } from '@/shared/hooks/useUnsavedChangesPrompt';
import type { ServiceError } from '@/shared/lib/serviceError';
import { useUiStore } from '@/shared/stores/uiStore';
import { ADDRESS_TYPES } from '@/shared/types/enums';

const addressDefaults: AddressSchemaInput = {
  receiverName: '',
  phoneNumber: '',
  streetAddress: '',
  provinceCode: '',
  wardCode: '',
  postalCode: '',
  addressType: ADDRESS_TYPES.SHIPPING,
  isDefault: false,
  label: '',
};

const addressTypeOptions = [
  { value: ADDRESS_TYPES.SHIPPING, Icon: House },
  { value: ADDRESS_TYPES.BILLING, Icon: Building2 },
  { value: ADDRESS_TYPES.BOTH, Icon: MapPin },
];

const addressLabelOptions = [
  { label: 'Nhà riêng', Icon: House },
  { label: 'Văn phòng', Icon: Building2 },
];

const AddressEditor = ({ id }: { id: string }) => {
  const isEditMode = Boolean(id);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const addToast = useUiStore((state) => state.addToast);
  const createAddress = useCreateAddress();
  const updateAddress = useUpdateAddress();
  const addressQuery = useAddress(id);
  const [continueTo, setContinueTo] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const closeDelete = useCallback(() => setConfirmDeleteOpen(false), []);
  const returnToCheckout = searchParams.get('returnTo') === 'checkout';
  const backTarget = returnToCheckout ? routePaths.checkoutAddress() : routes.profileAddresses;
  const address = addressQuery.data;
  const addressError = addressQuery.error as ServiceError | null;
  const notFound = isEditMode && (
    addressError?.code === 'ADDRESS_NOT_FOUND' || addressError?.status === 404 || (addressQuery.isSuccess && !address)
  );
  const {
    clearErrors,
    control,
    formState: { errors, isDirty, isSubmitting },
    handleSubmit,
    register,
    reset,
    setError,
    setValue,
  } = useForm<AddressSchemaInput>({
    resolver: zodResolver(addressSchema),
    defaultValues: addressDefaults,
  });

  const provinceCode = useWatch({ control, name: 'provinceCode' });
  const wardCode = useWatch({ control, name: 'wardCode' });
  const addressLabel = useWatch({ control, name: 'label' });
  const { provinces, wards } = useAddressCatalog(provinceCode);
  const provinceOptions = provinces.data ?? [];
  const wardOptions = wards.data ?? [];
  const provinceAvailable = provinceOptions.some((province) => province.code === provinceCode);
  const wardAvailable = wardOptions.some((ward) => ward.code === wardCode);
  const storedLocationNeedsReview = address && (!address.provinceCode || !address.wardCode);
  const locationUnavailable = (provinces.isSuccess && provinceOptions.length === 0)
    || (provinceAvailable && wards.isSuccess && wardOptions.length === 0);

  useUnsavedChangesPrompt(isDirty && !continueTo);

  useEffect(() => {
    if (continueTo) navigate(continueTo);
  }, [continueTo, navigate]);

  useEffect(() => {
    if (address) {
      const { receiverName, phoneNumber, streetAddress, postalCode, addressType, isDefault, label } = address;
      reset({
        receiverName, phoneNumber, streetAddress, postalCode, addressType, isDefault, label,
        provinceCode: address.provinceCode ?? '',
        wardCode: address.wardCode ?? '',
      });
    }
  }, [address, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    if (!provinceAvailable || !wardAvailable) {
      setError(provinceAvailable ? 'wardCode' : 'provinceCode', { message: 'Chọn địa chỉ từ danh mục hiện hành.' });
      return;
    }

    try {
      const saved = isEditMode
        ? await updateAddress.mutateAsync({ addressId: id, payload: values })
        : await createAddress.mutateAsync(values);

      reset(values);
      addToast({ tone: 'success', title: isEditMode ? 'Đã cập nhật địa chỉ' : 'Đã thêm địa chỉ mới' });
      setContinueTo(returnToCheckout ? routePaths.checkoutAddress(saved.id) : routes.profileAddresses);
    } catch (error) {
      const serviceError = error as ServiceError;
      Object.entries(serviceError.fieldErrors ?? {}).forEach(([field, message]) => {
        if (Object.prototype.hasOwnProperty.call(addressDefaults, field)) {
          setError(field as keyof AddressSchemaInput, { message });
        }
      });
      setFormError(error instanceof Error ? error.message : 'Không thể lưu địa chỉ. Vui lòng thử lại.');
    }
  });

  const title = isEditMode ? 'Chỉnh sửa địa chỉ nhận hàng' : 'Thêm địa chỉ nhận hàng mới';
  const backLabel = returnToCheckout ? 'Quay lại thanh toán' : 'Quay lại sổ địa chỉ';

  return (
    <>
      <PageSEO description="Thêm hoặc cập nhật địa chỉ nhận hàng tại Fashion Shop." noIndex path={isEditMode ? routePaths.profileAddressEdit(id) : routes.profileAddressNew} title={title} />
      <AccountWorkspace
        breadcrumbParent={{ label: 'Sổ địa chỉ', to: routes.profileAddresses }}
        description={returnToCheckout ? 'Lưu địa chỉ nhận hàng để tiếp tục thanh toán.' : 'Lưu thông tin người nhận và địa chỉ giao hàng.'}
        eyebrow="Tài khoản"
        headingInPanel
        title={title}
      >
        {isEditMode && addressQuery.isLoading ? <LoadingOverlay className="min-h-[320px] border-none" inline label="Đang tải địa chỉ…" /> : null}
        {notFound ? (
          <EmptyState
            action={<Link className={buttonStyles({})} to={backTarget}>{backLabel}</Link>}
            description="Địa chỉ này không còn trong sổ địa chỉ của bạn."
            title="Không tìm thấy địa chỉ"
          />
        ) : null}
        {isEditMode && addressQuery.isError && !notFound ? (
          <ErrorCard
            action={<Button onClick={() => void addressQuery.refetch()}>Thử lại</Button>}
            className="m-5"
            description="Vui lòng thử tải lại địa chỉ đã lưu."
            title="Không thể tải địa chỉ"
          />
        ) : null}
        {(!isEditMode || (address && !addressQuery.isError)) ? (
          <form aria-busy={isSubmitting} className="rounded-card border border-border bg-surface lg:border-transparent" onSubmit={onSubmit}>
            <fieldset aria-labelledby="address-fields-title" className="min-w-0 space-y-5 p-5 sm:p-8" disabled={isSubmitting}>
              <h2 className="text-lg font-semibold lg:sr-only" id="address-fields-title">Thông tin nhận hàng</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input aria-required="true" autoComplete="section-delivery shipping name" error={errors.receiverName?.message} label="Họ và tên người nhận" placeholder="Nhập tên người nhận" variant="account" {...register('receiverName')} />
                <Input aria-required="true" autoComplete="section-delivery shipping tel" error={errors.phoneNumber?.message} label="Số điện thoại liên hệ" placeholder="Nhập số điện thoại" type="tel" variant="account" {...register('phoneNumber')} />
              </div>
              {storedLocationNeedsReview ? (
                <p className="rounded-input bg-surface-muted p-3 text-sm text-text-secondary" role="status">
                  Địa chỉ đã lưu theo danh mục cũ. Chọn lại tỉnh và xã để cập nhật.
                  <span className="mt-1 block">{[address.ward, address.district, address.city].filter(Boolean).join(', ')}</span>
                </p>
              ) : null}
              <div className="grid gap-5 sm:grid-cols-2">
                <Select
                  aria-required="true"
                  disabled={provinces.isPending || provinces.isError}
                  error={errors.provinceCode?.message}
                  label="Tỉnh / Thành phố"
                  value={provinceAvailable ? provinceCode : ''}
                  variant="account"
                  {...register('provinceCode', { onChange: () => {
                    setValue('wardCode', '', { shouldDirty: true });
                    clearErrors('wardCode');
                  } })}
                >
                  <option value="">{provinces.isPending ? 'Đang tải tỉnh, thành phố…' : 'Chọn tỉnh, thành phố'}</option>
                  {provinceOptions.map((province) => <option key={province.code} value={province.code}>{province.name}</option>)}
                </Select>
                <Select
                  aria-required="true"
                  disabled={!provinceAvailable || wards.isPending || wards.isError}
                  error={errors.wardCode?.message}
                  label="Xã / Phường / Đặc khu"
                  value={wardAvailable ? wardCode : ''}
                  variant="account"
                  {...register('wardCode')}
                >
                  <option value="">{provinceAvailable && wards.isPending ? 'Đang tải địa bàn…' : 'Chọn xã, phường, đặc khu'}</option>
                  {wardOptions.map((ward) => <option key={ward.code} value={ward.code}>{ward.name}</option>)}
                </Select>
              </div>
              {provinces.isError || (provinceAvailable && wards.isError) || locationUnavailable ? (
                <div className="flex flex-wrap items-center gap-3 text-sm text-danger" role="alert">
                  Chưa tải được danh mục địa chỉ.
                  <Button onClick={() => void (provinceAvailable ? wards.refetch() : provinces.refetch())} size="sm" variant="ghost">
                    Thử lại danh mục
                  </Button>
                </div>
              ) : null}
              <div className="grid gap-5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <Input aria-required="true" autoComplete="section-delivery shipping address-line1" error={errors.streetAddress?.message} label="Số nhà, tòa nhà, tên đường" placeholder="Nhập địa chỉ cụ thể" variant="account" {...register('streetAddress')} />
                </div>
                <Input autoComplete="section-delivery shipping postal-code" error={errors.postalCode?.message} label="Mã bưu chính (tùy chọn)" placeholder="Nhập mã bưu chính" variant="account" {...register('postalCode')} />
              </div>
              <fieldset className="min-w-0">
                <legend className="mb-2 text-sm font-medium lg:text-xs lg:font-semibold lg:uppercase lg:tracking-wide">Loại địa chỉ</legend>
                <div className="flex flex-wrap gap-2">
                  {addressTypeOptions.map(({ value, Icon }) => (
                    <label className="cursor-pointer" key={value}>
                      <input
                        aria-describedby={errors.addressType ? 'address-type-error' : undefined}
                        aria-invalid={Boolean(errors.addressType)}
                        className="peer sr-only"
                        type="radio"
                        value={value}
                        {...register('addressType')}
                      />
                      <span className="flex min-h-11 items-center gap-2 rounded-button border border-border bg-surface-muted px-3 text-sm text-text-secondary peer-checked:border-text-primary peer-checked:bg-text-primary peer-checked:text-surface peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-primary peer-disabled:opacity-70">
                        <Icon aria-hidden="true" className="h-4 w-4" />
                        {addressTypeLabels[value]}
                      </span>
                    </label>
                  ))}
                </div>
                {errors.addressType ? <p className="mt-2 text-sm text-danger" id="address-type-error" role="alert">{errors.addressType.message}</p> : null}
              </fieldset>
              <div className="space-y-2">
                <Input error={errors.label?.message} id="address-label" label="Nhãn địa chỉ (tùy chọn)" placeholder="Nhập nhãn địa chỉ" variant="account" {...register('label')} />
                <div aria-label="Chọn nhanh nhãn địa chỉ" className="flex flex-wrap gap-2" role="group">
                  {addressLabelOptions.map(({ label, Icon }) => (
                    <Button
                      aria-controls="address-label"
                      aria-pressed={addressLabel === label}
                      className="!px-3 !text-sm !font-medium !normal-case !tracking-normal aria-pressed:border-brand-primary aria-pressed:text-brand-primary"
                      key={label}
                      onClick={() => setValue('label', label, { shouldDirty: true, shouldValidate: true })}
                      variant="secondary"
                    >
                      <Icon aria-hidden="true" className="size-4" />
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
              <Checkbox
                className="accent-brand-primary"
                description="Địa chỉ này được ưu tiên khi chọn địa chỉ nhận hàng tại bước thanh toán."
                error={errors.isDefault?.message}
                label="Đặt làm địa chỉ mặc định"
                {...register('isDefault')}
              />
              {formError ? <p className="text-sm text-danger" role="alert">{formError}</p> : null}
            </fieldset>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-muted p-5 sm:px-8 sm:py-5">
              <Button className="!px-0 !text-sm !tracking-normal" disabled={isSubmitting} onClick={() => navigate(backTarget)} variant="ghost">{backLabel}</Button>
              <div className="flex flex-wrap items-center gap-2">
                {isEditMode ? (
                  <Button className="!px-3 !text-danger !text-sm !tracking-normal" disabled={isSubmitting} onClick={() => setConfirmDeleteOpen(true)} variant="ghost">
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                    Xóa địa chỉ
                  </Button>
                ) : null}
                <Button className="account-primary-action" loading={isSubmitting} type="submit">{isEditMode ? 'Cập nhật thay đổi' : 'Lưu địa chỉ'}</Button>
              </div>
            </div>
          </form>
        ) : null}
      </AccountWorkspace>
      {confirmDeleteOpen && address ? (
        <DeleteAddressDialog address={address} onClose={closeDelete} onDeleted={() => setContinueTo(backTarget)} />
      ) : null}
    </>
  );
};

export const AddressFormPage = () => {
  const { id = '' } = useParams();
  return <AddressEditor id={id} key={id} />;
};

export default AddressFormPage;
