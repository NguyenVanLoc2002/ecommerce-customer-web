import { apiClient } from '@/shared/lib/axios';
import type { ApiResponse } from '@/shared/types/api.types';

type Province = { code: string; name: string };
type Ward = Province & { provinceCode: string };

export const addressCatalogService = {
  provinces: () => apiClient.get<ApiResponse<Province[]>, Province[]>('/locations/provinces'),
  wards: (provinceCode: string) =>
    apiClient.get<ApiResponse<Ward[]>, Ward[]>(`/locations/provinces/${encodeURIComponent(provinceCode)}/wards`),
};
