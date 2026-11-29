import { getCustomerOrder } from '@/shared/services/getCustomerOrder';
import { apiClient } from '@/shared/lib/axios';
import { toCommerceOrder, toCommerceOrderFromListItem } from '@/shared/lib/apiMappers';
import type { ApiResponse, PagedResponse } from '@/shared/types/api.types';
import type { OrderResponse, OrderListItemResponse } from '@/shared/types/commerce.types';

export type OrderHistoryFilters = {
  page?: number;
  statuses?: OrderListItemResponse['status'][];
  keyword?: string;
  createdFrom?: string;
};

export const ordersService = {
  async getOrders({ page = 0, statuses, keyword, createdFrom }: OrderHistoryFilters = {}) {
    const search = new URLSearchParams();
    if (page > 0) search.set('page', String(page));
    if (statuses?.length) search.set('statuses', statuses.join(','));
    if (keyword) search.set('keyword', keyword);
    if (createdFrom) search.set('createdFrom', createdFrom);

    const response = await apiClient.get<ApiResponse<PagedResponse<OrderListItemResponse>>, PagedResponse<OrderListItemResponse>>(
      search.size ? '/orders?' + search : '/orders',
    );
    return {
      ...response,
      items: response.items.map(toCommerceOrderFromListItem),
    };
  },
  getOrderById: getCustomerOrder,
  async cancelOrder(orderId: string) {
    const response = await apiClient.post<ApiResponse<OrderResponse>, OrderResponse>(`/orders/my/${orderId}/cancel`);
    return toCommerceOrder(response);
  },
};
