import { AlertCircle, Truck } from 'lucide-react';

import { formatCheckoutDeliveryEstimate } from '@/features/checkout/lib/formatCheckoutDeliveryEstimate';
import { Button } from '@/shared/components/ui/Button';
import type { CheckoutCarrierOption, DeliveryEstimate } from '@/shared/types/commerce.types';
import { cn } from '@/shared/utils/cn';
import { formatVnd } from '@/shared/utils/formatVnd';

type CheckoutCarrierSelectorProps = {
  options: CheckoutCarrierOption[];
  selectedCarrierId: string;
  onChange: (carrierId: string) => void;
  onRetry: () => void;
  onRetryPreview?: () => void;
  errorMessage?: string | null;
  selectionError?: string | null;
  shippingServiceName?: string | null;
  shippingFee?: number;
  deliveryEstimate?: DeliveryEstimate;
  previewError?: string | null;
  carrierLoading?: boolean;
  previewLoading?: boolean;
};

export const CheckoutCarrierSelector = ({
  carrierLoading = false, deliveryEstimate, errorMessage, onChange, onRetry, onRetryPreview,
  options, previewError, previewLoading = false, selectionError, selectedCarrierId, shippingFee, shippingServiceName,
}: CheckoutCarrierSelectorProps) => {
  const deliveryEstimateLabel = formatCheckoutDeliveryEstimate(deliveryEstimate);

  return (
    <section className="checkout-carriers space-y-3">
      <div className="checkout-section-title">
        <h2 className="checkout-section-heading">
          <Truck aria-hidden="true" className="md:hidden" size={16} />
          <span className="md:hidden">Phương thức vận chuyển</span>
          <span className="hidden md:inline">2. Đơn vị vận chuyển</span>
        </h2>
        {options.length > 0 ? <span className="checkout-kicker hidden md:inline">Chọn một đơn vị</span> : null}
      </div>
      <p className="text-xs leading-relaxed text-text-secondary md:hidden">Cước vận chuyển được tính theo địa chỉ thực tế.</p>
      {carrierLoading ? <p className="checkout-info" role="status">Đang tải phương thức vận chuyển…</p> : null}
      {errorMessage ? (
        <div className="checkout-info checkout-info--error items-center" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <p>{errorMessage}</p>
          <Button className="ml-auto shrink-0" onClick={onRetry} size="sm" variant="secondary">Thử lại</Button>
        </div>
      ) : null}
      {!carrierLoading && !errorMessage && options.length === 0 ? <p className="checkout-info" role="status">Hiện chưa có đơn vị vận chuyển. Phí giao hàng sẽ theo báo giá của hệ thống.</p> : null}
      {!errorMessage && options.length > 0 ? (
        <fieldset className="grid gap-3">
          <legend className="sr-only">Đơn vị vận chuyển</legend>
          {options.map((option) => {
            const checked = option.id === selectedCarrierId;
            return (
              <label className={cn('checkout-choice flex cursor-pointer items-start gap-3', checked && 'is-selected')} key={option.id}>
                <input checked={checked} className="sr-only" name="shipping-carrier" onChange={() => onChange(option.id)} type="radio" value={option.id} />
                <div className={cn('flex min-w-0 flex-1 items-start gap-3', checked && 'is-selected')}>
                  <span aria-hidden="true" className="checkout-radio" />
                  <div className="min-w-0 flex-1 space-y-1 text-xs">
                    <p className="font-semibold">{option.name}</p>
                    {checked && shippingServiceName && shippingServiceName !== option.name ? <p className="text-text-secondary">{shippingServiceName}</p> : null}
                    {checked && deliveryEstimateLabel ? <p className="text-text-secondary">{deliveryEstimateLabel}</p> : option.description ? <p className="text-text-secondary">{option.description}</p> : null}
                  </div>
                  {checked && shippingFee !== undefined ? <p className="shrink-0 text-xs font-semibold">{formatVnd(shippingFee)}</p> : null}
                </div>
              </label>
            );
          })}
        </fieldset>
      ) : null}
      {options.length > 0 && !errorMessage ? (
        <p className="checkout-info max-md:!hidden"><Truck aria-hidden="true" size={16} /> Mức cước được tính theo địa chỉ nhận hàng và báo giá của đơn vị đã chọn.</p>
      ) : null}
      {previewLoading ? <p className="text-xs text-text-secondary" role="status">Đang cập nhật phí vận chuyển…</p> : null}
      {selectionError || previewError ? (
        <div className="checkout-info checkout-info--error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <p>{selectionError || previewError}</p>
          {previewError && onRetryPreview ? <Button className="ml-auto shrink-0" onClick={onRetryPreview} size="sm" variant="secondary">Tính lại</Button> : null}
        </div>
      ) : null}
    </section>
  );
};
