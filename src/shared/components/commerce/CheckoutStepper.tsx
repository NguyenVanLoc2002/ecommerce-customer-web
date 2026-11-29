import { Check } from 'lucide-react';

import { cn } from '@/shared/utils/cn';

const labels = ['Địa chỉ', 'Thanh toán', 'Khuyến mãi', 'Xem lại'];
const desktopLabels = ['Địa chỉ nhận hàng', 'Thanh toán', 'Khuyến mãi', 'Xem lại & xác nhận'];
const addressLabels = ['Địa chỉ', 'Vận chuyển', 'Thanh toán', 'Xem lại'];
const reviewLabels = ['Giỏ hàng', 'Địa chỉ', 'Giao nhận', 'Xác nhận'];

type CheckoutStep = 'address' | 'payment' | 'voucher' | 'review';
const stepIndex: Record<CheckoutStep, number> = { address: 0, payment: 1, voucher: 2, review: 3 };

export const CheckoutStepper = ({ currentStep }: { currentStep: CheckoutStep }) => {
  const current = stepIndex[currentStep];
  const mobileLabels = currentStep === 'address' ? addressLabels : currentStep === 'review' ? reviewLabels : labels;

  return (
    <nav aria-label="Các bước thanh toán" className={`checkout-stepper checkout-stepper--${currentStep}`}>
      {currentStep === 'payment' ? (
        <p aria-hidden="true" className="checkout-payment-step-caption">
          <strong>Bước 2 / 4 · Thanh toán</strong><span>Tiếp theo: Khuyến mãi</span>
        </p>
      ) : null}
      <ol>
        {desktopLabels.map((label, index) => (
          <li aria-current={index === current ? 'step' : undefined} className={cn(index < current && 'is-complete')} key={label}>
            <span aria-hidden="true" className="checkout-step-marker">{index < current ? <Check size={12} /> : index + 1}</span>
            <span className="checkout-step-text">
              {currentStep === 'payment' ? <small className="hidden md:block">Bước {index + 1}</small> : null}
              <span className="hidden md:inline">{label}</span>
              <span className="md:hidden">{currentStep === 'voucher' && index === 3 ? <span className="sr-only">{mobileLabels[index]}</span> : mobileLabels[index]}</span>
              {currentStep === 'address' ? <small className="hidden md:block">{index === current ? 'Đang thực hiện' : 'Chưa bắt đầu'}</small> : null}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
};
