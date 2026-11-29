import type { ReactNode } from 'react';

import { CheckoutStepper } from '@/shared/components/commerce/CheckoutStepper';

type CheckoutFrameProps = {
  step: 'address' | 'payment' | 'voucher' | 'review';
  heading: ReactNode;
  children: ReactNode;
  context?: ReactNode;
  summary?: ReactNode;
  actions?: ReactNode;
};

export const CheckoutFrame = ({ step, heading, children, context, summary, actions }: CheckoutFrameProps) => (
  <div className={`checkout-frame checkout-frame--${step}`}>
    <div className="checkout-progress"><CheckoutStepper currentStep={step} /></div>
    {context ? <div className="checkout-context">{context}</div> : null}
    <div className="checkout-heading">{heading}</div>
    <div className="checkout-content">{children}</div>
    {summary ? <div className="checkout-aside">{summary}</div> : null}
    {actions ? <div className="checkout-actions">{actions}</div> : null}
  </div>
);
