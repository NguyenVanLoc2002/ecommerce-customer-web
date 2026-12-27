import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { queryKeys } from '@/constants/queryKeys';
import { reviewService } from '@/shared/services/reviewService';
import { useAuthStore } from '@/shared/stores/authStore';
import type { ReviewCreateRequest } from '@/shared/types/review.types';

export const useProductReviews = (productId: string, enabled = true) =>
  useQuery({
    queryKey: queryKeys.reviews.product(productId),
    queryFn: () => reviewService.getProductReviews(productId),
    enabled: Boolean(productId) && enabled,
  });

export const useMyReviews = (page = 0, rating?: number) => {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: [...queryKeys.reviews.mine, 'list', page, rating],
    queryFn: () => reviewService.getMyReviews(page, rating),
    enabled: Boolean(user),
  });
};

export const useMyRatingCounts = () => {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: [...queryKeys.reviews.mine, 'rating-counts'],
    queryFn: reviewService.getMyRatingCounts,
    enabled: Boolean(user),
  });
};

export const useMyReviewImages = (reviewId: string) => {
  const customerId = useAuthStore((state) => state.user?.id);

  return useQuery({
    queryKey: [...queryKeys.reviews.mine, 'images', customerId, reviewId],
    queryFn: ({ signal }) => reviewService.getMyReviewImages(reviewId, signal),
    enabled: Boolean(customerId),
  });
};

type ThumbnailState = { url?: string; failed?: boolean };

export const useMyReviewThumbnail = (reviewId: string, assetId: string) => {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ThumbnailState>({});

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;

    void reviewService.getMyReviewThumbnail(reviewId, assetId, controller.signal).then((blob) => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      setState({ url: objectUrl });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ failed: true });
    });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [assetId, attempt, reviewId]);

  return {
    ...state,
    fail: () => setState({ failed: true }),
    retry: () => {
      setState({});
      setAttempt((previous) => previous + 1);
    },
  };
};

export const useReviewedItemIds = (orderId: string, enabled: boolean) =>
  useQuery({
    queryKey: [...queryKeys.reviews.mine, 'order-items', orderId],
    queryFn: () => reviewService.getReviewedItemIds(orderId),
    enabled: enabled && Boolean(orderId),
  });

export const useCreateReview = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ReviewCreateRequest) => reviewService.createReview(payload),
    onSuccess: (review) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.reviews.mine });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reviews.product(review.productId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.detail(review.orderId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.list });
    },
  });
};
