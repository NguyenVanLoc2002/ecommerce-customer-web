import type { ProductImage } from '@/shared/types/catalog.types';
import type { Address } from '@/shared/types/address.types';
import type { OrderStatus, PaymentMethod } from '@/shared/types/enums';
import type { PaymentProvider } from '@/shared/types/payment.types';

export type CustomerAddress = Address;

export interface CartItem {
  id: string;
  productId: string;
  productSlug: string;
  productName: string;
  brandName: string;
  variantId: string;
  variantName?: string;
  sku: string;
  color: string;
  size: string;
  quantity: number;
  unitPrice: number;
  compareAtPrice?: number;
  subtotal: number;
  stockAvailable: number;
  primaryImage: ProductImage;
  isStale: boolean;
}

export interface CartTotals {
  totalItems: number;
  subTotal: number;
  shippingFee: number;
  discountTotal: number;
  grandTotal: number;
}

export interface CheckoutCarrierOption {
  id: string;
  code: string;
  name: string;
  providerType: string;
  logoUrl?: string | null;
  description?: string | null;
}

export interface FreeShippingProgress {
  enabled: boolean;
  threshold: number;
  eligibleAmount: number;
  remainingAmount: number;
  qualified: boolean;
  currency: 'VND';
  policyRevision: number;
}

export type StorefrontVatSummary =
  | { kind: 'INCLUDED_SINGLE_RATE'; rateFraction: number }
  | { kind: 'INCLUDED_MULTIPLE_RATES' | 'NOT_TAXABLE' };

export interface StorefrontPricing {
  freeShipping?: FreeShippingProgress;
  vatSummary?: StorefrontVatSummary;
}

export interface CommerceCart extends CartTotals, StorefrontPricing {
  id: string;
  items: CartItem[];
  updatedAt: string;
  staleItemCount: number;
}

export interface VoucherPreview {
  freeShipping?: FreeShippingProgress;
  code: string;
  isApplicable: boolean;
  message: string;
  description: string;
  discountAmount: number;
}

export interface OrderItem {
  id: string;
  productId: string;
  productSlug: string;
  productName: string;
  brandName: string;
  variantId: string;
  variantName?: string;
  sku: string;
  color: string;
  size: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  primaryImage: ProductImage;
}

export interface CommerceOrder extends CartTotals {
  id: string;
  code: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  carrierId?: string;
  carrierCode?: string;
  carrierName?: string;
  carrierProviderType?: string;
  deliveryEstimate?: DeliveryEstimate;
  paymentMethod: PaymentMethod;
  paymentStatus?: string;
  customerNote: string;
  voucherCode?: string;
  items: OrderItem[];
  remainingItemLines?: number;
  shippingAddress: CustomerAddress;
  canCancel: boolean;
}

export interface CartItemResponse {
  id: string;
  variantId: string;
  variantName: string | null;
  sku: string | null;
  productId: string;
  productSlug: string;
  productName: string;
  brandName: string | null;
  productImageUrl: string | null;
  unitPrice: number;
  salePrice: number | null;
  quantity: number;
  availableStock: number;
  lineTotal: number;
  createdAt: string;
}

export interface CartResponse extends StorefrontPricing {
  id: string;
  items: CartItemResponse[];
  totalItems: number;
  subTotal: number;
  updatedAt: string;
}

export interface ValidateVoucherResponse {
  freeShipping?: FreeShippingProgress;
  voucherCode: string;
  promotionName: string | null;
  discountType: string | null;
  discountValue: number | null;
  discountAmount: number;
  orderAmount: number;
  finalAmount: number;
}

export interface OrderItemResponse {
  id: string;
  productId: string | null;
  productSlug: string | null;
  productName: string;
  brandName: string | null;
  variantId?: string | null;
  variantName: string | null;
  sku: string | null;
  unitPrice: number;
  salePrice?: number | null;
  effectivePrice?: number | null;
  quantity: number;
  lineTotal: number;
  productImageUrl: string | null;
}

export interface OrderListItemResponse {
  id: string;
  orderCode: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod | null;
  paymentStatus: string | null;
  itemsPreview?: OrderItemResponse[];
  remainingItemLines?: number;
  totalItems: number;
  totalAmount: number;
  createdAt: string;
}

export interface CheckoutCarrierOptionResponse {
  id: string;
  code: string;
  name: string;
  providerType: string;
  logoUrl: string | null;
  description: string | null;
}

export interface DeliveryEstimate {
  serviceCode: string;
  source: 'CONFIGURED_SLA';
  basis: 'CARRIER_HANDOVER';
  minBusinessDays: number;
  maxBusinessDays: number;
}

export interface OrderPreviewResponse extends StorefrontPricing {
  deliveryEstimate?: DeliveryEstimate;
  carrierId: string | null;
  carrierCode: string | null;
  carrierName: string | null;
  carrierProviderType: string | null;
  shippingServiceName: string | null;
  paymentMethod: PaymentMethod | null;
  subTotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  voucherCode: string | null;
  customerNote: string | null;
  confirmationToken?: string;
}

export interface OrderPreview extends StorefrontPricing {
  deliveryEstimate?: DeliveryEstimate;
  carrierId?: string | null;
  carrierCode?: string | null;
  carrierName?: string | null;
  carrierProviderType?: string | null;
  shippingServiceName?: string | null;
  paymentMethod?: PaymentMethod | null;
  subTotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  voucherCode?: string | null;
  customerNote?: string | null;
  confirmationToken?: string;
}

export interface OrderResponse {
  id: string;
  orderCode: string;
  customerId: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod | null;
  paymentStatus: string | null;
  carrierId: string | null;
  carrierCode: string | null;
  carrierName: string | null;
  carrierProviderType: string | null;
  deliveryEstimate?: DeliveryEstimate;
  receiverName?: string;
  receiverPhone?: string;
  shippingStreet?: string;
  shippingReceiverName?: string;
  shippingPhoneNumber?: string;
  shippingStreetAddress?: string;
  shippingWard: string;
  shippingDistrict?: string | null;
  shippingCity: string;
  shippingPostalCode: string | null;
  subTotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  voucherCode: string | null;
  customerNote: string | null;
  items: OrderItemResponse[];
  createdAt: string;
  updatedAt?: string;
}

export interface CheckoutDraft {
  shippingAddressId: string;
  selectedCarrierId: string;
  paymentMethod: PaymentMethod;
  paymentProvider: PaymentProvider;
  customerNote: string;
  voucherCode: string;
  voucherPreview: VoucherPreview | null;
}

export interface CheckoutOrderInput {
  confirmationToken?: string;
  shippingAddressId: string;
  carrierId?: string;
  paymentMethod: PaymentMethod;
  customerNote: string;
  voucherCode?: string;
}

export type PlaceOrderInput = CheckoutOrderInput;

export type OrderPreviewInput = CheckoutOrderInput;
