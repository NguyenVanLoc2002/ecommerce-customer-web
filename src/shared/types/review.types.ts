import type { ProductImage } from '@/shared/types/catalog.types';

export const REVIEW_STATUSES = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;

export type RatingCount = { rating: number; count: number };

export type ReviewStatus = (typeof REVIEW_STATUSES)[keyof typeof REVIEW_STATUSES];

export interface Review {
  id: string;
  productId: string;
  rating: number;
  comment: string;
  createdAt: string;
  status: ReviewStatus;
  authorName: string;
  verifiedPurchase: boolean;
  variantId?: string;
  variantName?: string;
  sku?: string;
  orderItemId?: string;
  title?: string;
}

export interface ReviewListItem extends Review {
  orderId: string;
  orderItemId: string;
  productSlug: string;
  productName: string;
  brandName: string;
  productImage: ProductImage;
  mediaCount: number;
}

export interface ReviewImageUpload {
  assetId: string;
  expiresAt: string;
}

export interface ReviewImage {
  assetId: string;
  type: 'IMAGE';
  contentType: string;
  sizeBytes: number;
  width: number;
  height: number;
  position: number;
  url: string;
  thumbnailUrl: string;
}

export interface ReviewCreateRequest {
  orderItemId: string;
  rating: number;
  comment: string;
  mediaAssetIds?: string[];
}

export interface ReviewResponse {
  id: string;
  customerId: string;
  customerName: string;
  productId: string;
  productSlug: string | null;
  productName: string;
  brandName: string | null;
  productImageUrl: string | null;
  variantId: string | null;
  variantName: string | null;
  sku: string | null;
  orderItemId: string;
  orderId: string | null;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
  adminNote: string | null;
  moderatedAt: string | null;
  moderatedBy: string | null;
  createdAt: string;
  updatedAt: string;
  mediaCount?: number;
  media?: ReviewImage[];
}
