import { useEffect, useRef, useState } from 'react';

import { reviewService } from '@/shared/services/reviewService';
import type { ReviewImageUpload } from '@/shared/types/review.types';

const MAX_IMAGES = 8;
const MAX_BYTES = 8 * 1024 * 1024;
const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp'];
export const acceptedReviewImages = acceptedTypes.join(',');

type ImageState =
  | { status: 'uploading' }
  | { status: 'ready'; asset: ReviewImageUpload }
  | { status: 'failed'; message: string };

export type ReviewImageDraft = { id: number; file: File } & ImageState;
type Draft = { orderItemId: string; images: ReviewImageDraft[]; selectionError?: string };

const expiredMessage = 'Ảnh tải lên đã hết hạn. Hãy thử tải lại ảnh.';

const getUploadMessage = (error: unknown) => {
  const code = error instanceof Error && 'code' in error ? error.code : undefined;
  switch (code) {
    case 'STORAGE_CONFIGURATION_INVALID':
      return 'Tính năng tải ảnh hiện chưa khả dụng. Bạn có thể bỏ ảnh và gửi đánh giá văn bản.';
    case 'STORAGE_METADATA_MISMATCH':
      return 'Ảnh không hợp lệ. Hãy chọn ảnh khác phù hợp với giới hạn.';
    case 'REVIEW_NOT_ELIGIBLE':
    case 'REVIEW_ALREADY_EXISTS':
      return 'Sản phẩm không còn đủ điều kiện gửi đánh giá. Hãy kiểm tra lại đơn hàng.';
    case 'BAD_REQUEST':
      return 'Không thể tải thêm ảnh cho sản phẩm này. Hãy sử dụng ảnh đã tải hoặc bỏ ảnh lỗi.';
  }
  return 'Không thể tải ảnh lên. Vui lòng thử lại.';
};

export const useReviewImageUploads = (orderItemId?: string) => {
  const [draft, setDraft] = useState<Draft>();
  const activeUpload = useRef<AbortController | null>(null);
  const nextId = useRef(0);
  const current = draft?.orderItemId === orderItemId ? draft : undefined;
  const images = current?.images ?? [];
  const isUploading = images.some((image) => image.status === 'uploading');
  const hasFailed = images.some((image) => image.status === 'failed');

  useEffect(() => {
    return () => {
      activeUpload.current?.abort();
      activeUpload.current = null;
    };
  }, [orderItemId]);

  const updateImage = (id: number, state: ImageState) => {
    setDraft((previous) => previous && previous.orderItemId === orderItemId
      ? {
        ...previous,
        images: previous.images.map((image) =>
          image.id === id ? { id, file: image.file, ...state } : image,
        ),
      }
      : previous);
  };

  const upload = async (selected: ReviewImageDraft[]) => {
    if (activeUpload.current || !orderItemId) return;
    const controller = new AbortController();
    activeUpload.current = controller;

    try {
      for (const image of selected) {
        try {
          const asset = await reviewService.uploadImage(orderItemId, image.file, controller.signal);
          if (controller.signal.aborted) return;
          updateImage(image.id, { status: 'ready', asset });
        } catch (error) {
          if (controller.signal.aborted) return;
          updateImage(image.id, { status: 'failed', message: getUploadMessage(error) });
        }
      }
    } finally {
      if (activeUpload.current === controller) activeUpload.current = null;
    }
  };

  const addImages = (files: File[]) => {
    if (!orderItemId || activeUpload.current || files.length === 0) return;
    const accepted: ReviewImageDraft[] = [];
    const errors: string[] = [];

    for (const file of files) {
      if (!acceptedTypes.includes(file.type) || file.size === 0 || file.size > MAX_BYTES) {
        errors.push(`${file.name}: chọn ảnh JPEG, PNG hoặc WebP có dung lượng từ 1 byte đến 8 MiB.`);
      } else if (images.length + accepted.length === MAX_IMAGES) {
        errors.push('Mỗi đánh giá chỉ đính kèm tối đa 8 ảnh.');
        break;
      } else {
        accepted.push({ id: nextId.current++, file, status: 'uploading' });
      }
    }

    setDraft({ orderItemId, images: [...images, ...accepted], selectionError: errors.join(' ') });
    if (accepted.length > 0) void upload(accepted);
  };

  const removeImage = (id: number) => {
    if (!current || activeUpload.current) return;
    setDraft({ ...current, images: images.filter((image) => image.id !== id), selectionError: undefined });
  };

  const retryImage = (image: ReviewImageDraft) => {
    if (activeUpload.current || image.status !== 'failed') return;
    updateImage(image.id, { status: 'uploading' });
    void upload([image]);
  };

  const getAssetIds = () => {
    if (activeUpload.current || isUploading || hasFailed) return null;
    const ids: string[] = [];
    for (const image of images) {
      if (image.status !== 'ready') return null;
      if (!(Date.parse(image.asset.expiresAt) > Date.now())) {
        updateImage(image.id, { status: 'failed', message: expiredMessage });
      } else {
        ids.push(image.asset.assetId);
      }
    }
    return ids.length === images.length ? ids : null;
  };

  const markAssetsUnavailable = () => {
    images.forEach((image) => {
      if (image.status === 'ready') {
        updateImage(image.id, { status: 'failed', message: 'Ảnh không còn sẵn sàng. Hãy thử tải lại ảnh.' });
      }
    });
  };

  return {
    images, isUploading, hasFailed, selectionError: current?.selectionError,
    addImages, removeImage, retryImage, getAssetIds, markAssetsUnavailable,
    clear: () => setDraft(undefined),
  };
};
