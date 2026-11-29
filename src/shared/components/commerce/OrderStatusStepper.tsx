import { Check } from 'lucide-react';

import { OrderStatusBadge } from '@/shared/components/commerce/OrderStatusBadge';
import { ORDER_STATUSES, type OrderStatus } from '@/shared/types/enums';
import { cn } from '@/shared/utils/cn';

type OrderStatusStepperProps = {
  status: OrderStatus;
};

const steps = ['Đã đặt đơn', 'Đã xác nhận', 'Đã bàn giao', 'Đã giao hàng'];

const activeIndexByStatus: Record<OrderStatus, number> = {
  [ORDER_STATUSES.PENDING]: 0,
  [ORDER_STATUSES.AWAITING_PAYMENT]: 0,
  [ORDER_STATUSES.CONFIRMED]: 1,
  [ORDER_STATUSES.PROCESSING]: 1,
  [ORDER_STATUSES.SHIPPED]: 2,
  [ORDER_STATUSES.DELIVERED]: 3,
  [ORDER_STATUSES.COMPLETED]: 3,
  [ORDER_STATUSES.CANCELLED]: -1,
};

export const OrderStatusStepper = ({ status }: OrderStatusStepperProps) => {
  const activeIndex = activeIndexByStatus[status];

  return (
    <section aria-label="Tiến độ đơn hàng" className="rounded-card bg-surface p-5 shadow-subtle md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xs font-bold uppercase tracking-wide">Tiến độ đơn hàng</h2>
        <OrderStatusBadge locale="vi" status={status} />
      </div>
      {activeIndex >= 0 ? (
        <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {steps.map((label, index) => (
            <li
              aria-current={index === activeIndex ? 'step' : undefined}
              className={cn(
                'flex min-h-12 items-center gap-2 rounded-chip px-2 py-2.5 text-xs leading-5 sm:flex-col sm:justify-center sm:text-center',
                index <= activeIndex ? 'bg-brand-subtle font-medium text-brand-primary' : 'bg-surface-muted text-text-secondary',
              )}
              key={label}
            >
              {index <= activeIndex ? <Check aria-hidden="true" className="size-4 shrink-0" /> : null}
              {label}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
};
