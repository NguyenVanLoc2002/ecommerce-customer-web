import { apiClient } from '@/shared/lib/axios';
import { toReview, toReviewListItem } from '@/shared/lib/apiMappers';
import type { ApiResponse, PagedResponse } from '@/shared/types/api.types';
import type { RatingCount, ReviewCreateRequest, ReviewImageUpload, ReviewResponse } from '@/shared/types/review.types';

const DEFAULT_PAGE_SIZE = 20;

export const reviewService = {
  async getProductReviews(productId: string) {
    const response = await apiClient.get<ApiResponse<PagedResponse<ReviewResponse>>, PagedResponse<ReviewResponse>>(
      `/reviews/product/${productId}?page=0&size=${DEFAULT_PAGE_SIZE}&sort=createdAt,desc`,
    );

    return {
      ...response,
      items: response.items.map(toReview),
    };
  },
  async getMyReviews(page = 0, rating?: number) {
    const search = new URLSearchParams({ page: String(page), size: String(DEFAULT_PAGE_SIZE), sort: 'createdAt,desc' });
    if (rating) search.set('rating', String(rating));
    const response = await apiClient.get<ApiResponse<PagedResponse<ReviewResponse>>, PagedResponse<ReviewResponse>>(
      '/reviews/my?' + search,
    );

    return {
      ...response,
      items: response.items.map(toReviewListItem),
    };
  },
  getMyRatingCounts() {
    return apiClient.get<ApiResponse<RatingCount[]>, RatingCount[]>('/reviews/my/rating-counts');
  },
  getReviewedItemIds(orderId: string) {
    const search = new URLSearchParams({ orderId });
    return apiClient.get<ApiResponse<string[]>, string[]>('/reviews/my/order-items?' + search);
  },
  async getMyReviewImages(reviewId: string, signal: AbortSignal) {
    const review = await apiClient.get<ApiResponse<ReviewResponse>, ReviewResponse>(
      `/reviews/my/${encodeURIComponent(reviewId)}`,
      { signal },
    );
    return (review.media ?? []).filter((attachment) => attachment.type === 'IMAGE');
  },
  getMyReviewThumbnail(reviewId: string, assetId: string, signal: AbortSignal) {
    return apiClient.get<Blob, Blob>(
      `/reviews/my/${encodeURIComponent(reviewId)}/media/${encodeURIComponent(assetId)}`,
      { params: { thumbnail: true }, responseType: 'blob', signal, timeout: 30_000 },
    );
  },
  uploadImage(orderItemId: string, file: File, signal: AbortSignal) {
    const body = new FormData();
    body.append('file', file);
    return apiClient.post<ApiResponse<ReviewImageUpload>, ReviewImageUpload>(
      '/reviews/media/uploads',
      body,
      { headers: { 'Content-Type': undefined }, params: { orderItemId }, signal, timeout: 60_000 },
    );
  },
  async createReview(payload: ReviewCreateRequest) {
    const response = await apiClient.post<ApiResponse<ReviewResponse>, ReviewResponse>('/reviews', payload);
    return toReviewListItem(response);
  },
};
