import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/constants/queryKeys';
import { getCustomerOrder } from '@/shared/services/getCustomerOrder';

export const useCustomerOrder = (orderId: string, enabled = true) =>
  useQuery({
    queryKey: queryKeys.orders.detail(orderId),
    queryFn: () => getCustomerOrder(orderId),
    enabled: enabled && Boolean(orderId),
  });
