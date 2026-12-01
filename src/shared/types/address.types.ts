import type { AddressType } from '@/shared/types/enums';

export interface Address {
  id: string;
  receiverName: string;
  phoneNumber: string;
  streetAddress: string;
  ward: string;
  district: string;
  provinceCode?: string;
  wardCode?: string;
  city: string;
  postalCode: string;
  addressType: AddressType;
  isDefault: boolean;
  label: string;
  fullAddress?: string;
  createdAt?: string;
}

export interface AddressResponse {
  id: string;
  receiverName: string;
  phoneNumber: string;
  streetAddress: string;
  ward: string;
  district?: string | null;
  provinceCode?: string | null;
  wardCode?: string | null;
  city: string;
  postalCode: string | null;
  addressType: AddressType;
  isDefault: boolean;
  label: string | null;
  fullAddress: string | null;
  createdAt: string;
}

export interface CreateAddressRequest {
  receiverName: string;
  phoneNumber: string;
  streetAddress: string;
  provinceCode: string;
  wardCode: string;
  postalCode?: string;
  addressType: AddressType;
  isDefault?: boolean;
  label?: string;
}

export type UpdateAddressRequest = Partial<CreateAddressRequest>;
