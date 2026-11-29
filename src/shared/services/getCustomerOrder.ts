import { toCommerceOrder } from '@/shared/lib/apiMappers';
import { apiClient } from '@/shared/lib/axios';
import type { ApiResponse } from '@/shared/types/api.types';
import type { OrderResponse } from '@/shared/types/commerce.types';

export const getCustomerOrder = async (orderId: string) => {
  const response = await apiClient.get<ApiResponse<OrderResponse>, OrderResponse>(`/orders/${orderId}`);
  return toCommerceOrder(response);
};
