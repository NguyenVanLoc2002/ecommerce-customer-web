import { X } from 'lucide-react';
import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { voucherSchema, type VoucherSchemaInput } from '@/features/checkout/services/checkoutSchemas';
import { Button } from '@/shared/components/ui/Button';

type VoucherFormProps = {
  defaultValue: string;
  onClear: () => void;
  onSubmit: (voucherCode: string) => void;
  loading?: boolean;
};

export const VoucherForm = ({ defaultValue, loading = false, onClear, onSubmit }: VoucherFormProps) => {
  const { formState: { errors }, handleSubmit, register, reset, resetField, watch } = useForm<VoucherSchemaInput>({
    resolver: zodResolver(voucherSchema),
    defaultValues: { voucherCode: defaultValue },
  });
  const hasInput = Boolean(watch('voucherCode'));

  useEffect(() => {
    reset({ voucherCode: defaultValue });
  }, [defaultValue, reset]);

  return (
    <form onSubmit={handleSubmit((values) => onSubmit(values.voucherCode))}>
      <label className="checkout-section-heading mb-2" htmlFor="checkout-voucher-code">Nhập mã ưu đãi</label>
      <div className="flex items-start gap-2">
        <div className="checkout-voucher-input min-w-0 flex-1">
          <input
            aria-describedby={errors.voucherCode ? 'checkout-voucher-error' : undefined}
            aria-invalid={Boolean(errors.voucherCode)}
            autoCapitalize="characters"
            className="w-full min-w-0 rounded bg-transparent px-3 py-3 pr-10 text-sm font-medium"
            id="checkout-voucher-code"
            placeholder="Mã ưu đãi"
            {...register('voucherCode')}
          />
          {hasInput ? (
            <button aria-label="Xóa mã đã nhập" className="absolute inset-y-0 right-0 grid w-11 place-items-center" onClick={() => { resetField('voucherCode', { defaultValue: '' }); onClear(); }} type="button">
              <X aria-hidden="true" size={16} />
            </button>
          ) : null}
        </div>
        <Button className="min-h-11 shrink-0 uppercase" disabled={loading} type="submit">{loading ? 'Đang áp dụng…' : 'Áp dụng'}</Button>
      </div>
      {errors.voucherCode ? <p className="mt-2 text-xs text-danger" id="checkout-voucher-error" role="alert">{errors.voucherCode.message}</p> : null}
    </form>
  );
};
