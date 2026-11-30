import type { DeliveryEstimate } from '@/shared/types/commerce.types';

export const formatCheckoutDeliveryEstimate = (estimate?: DeliveryEstimate) => {
  if (estimate?.basis !== 'CARRIER_HANDOVER') return undefined;

  const { minBusinessDays, maxBusinessDays } = estimate;
  const days = minBusinessDays === maxBusinessDays ? minBusinessDays : `${minBusinessDays}–${maxBusinessDays}`;
  return `Dự kiến ${days} ngày làm việc sau khi bàn giao cho đơn vị vận chuyển.`;
};
