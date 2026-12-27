import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/constants/queryKeys';
import { addressCatalogService } from '@/features/profile/services/addressCatalogService';

const staleTime = 60 * 60 * 1000;

export const useAddressCatalog = (provinceCode: string) => {
  const provinces = useQuery({
    queryKey: queryKeys.addressCatalog.provinces,
    queryFn: addressCatalogService.provinces,
    staleTime,
  });
  const wards = useQuery({
    queryKey: queryKeys.addressCatalog.wards(provinceCode),
    queryFn: () => addressCatalogService.wards(provinceCode),
    enabled: provinces.data?.some((province) => province.code === provinceCode) ?? false,
    staleTime,
  });

  return { provinces, wards };
};
