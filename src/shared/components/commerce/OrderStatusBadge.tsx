import { Badge } from '@/shared/components/ui/Badge';
import { ORDER_STATUSES, type OrderStatus } from '@/shared/types/enums';

type OrderStatusBadgeProps = {
  status: OrderStatus;
  locale?: 'en' | 'vi';
};

const vietnameseLabels: Record<OrderStatus, string> = {
  [ORDER_STATUSES.PENDING]: 'Chờ xác nhận',
  [ORDER_STATUSES.AWAITING_PAYMENT]: 'Chờ thanh toán',
  [ORDER_STATUSES.CONFIRMED]: 'Đã xác nhận',
  [ORDER_STATUSES.PROCESSING]: 'Đang xử lý',
  [ORDER_STATUSES.SHIPPED]: 'Đang giao hàng',
  [ORDER_STATUSES.DELIVERED]: 'Đã giao hàng',
  [ORDER_STATUSES.COMPLETED]: 'Hoàn tất',
  [ORDER_STATUSES.CANCELLED]: 'Đã hủy',
};

const englishLabels: Record<OrderStatus, string> = {
  [ORDER_STATUSES.PENDING]: 'Pending',
  [ORDER_STATUSES.AWAITING_PAYMENT]: 'Awaiting Payment',
  [ORDER_STATUSES.CONFIRMED]: 'Confirmed',
  [ORDER_STATUSES.PROCESSING]: 'Processing',
  [ORDER_STATUSES.SHIPPED]: 'Shipped',
  [ORDER_STATUSES.DELIVERED]: 'Delivered',
  [ORDER_STATUSES.COMPLETED]: 'Completed',
  [ORDER_STATUSES.CANCELLED]: 'Cancelled',
};

const tones: Record<OrderStatus, 'brand' | 'sale' | 'neutral'> = {
  [ORDER_STATUSES.PENDING]: 'neutral',
  [ORDER_STATUSES.AWAITING_PAYMENT]: 'neutral',
  [ORDER_STATUSES.CONFIRMED]: 'brand',
  [ORDER_STATUSES.PROCESSING]: 'neutral',
  [ORDER_STATUSES.SHIPPED]: 'neutral',
  [ORDER_STATUSES.DELIVERED]: 'brand',
  [ORDER_STATUSES.COMPLETED]: 'brand',
  [ORDER_STATUSES.CANCELLED]: 'sale',
};

export const OrderStatusBadge = ({ status, locale = 'en' }: OrderStatusBadgeProps) => (
  <Badge
    className={locale === 'vi' && status === ORDER_STATUSES.SHIPPED
      ? 'bg-brand-subtle text-brand-primary ring-0'
      : locale === 'en' && status === ORDER_STATUSES.COMPLETED ? 'bg-text-primary text-surface ring-0' : undefined}
    tone={tones[status]}
  >
    {(locale === 'vi' ? vietnameseLabels : englishLabels)[status]}
  </Badge>
);
