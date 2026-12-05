import { useId, useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { useMyReviewImages, useMyReviewThumbnail } from '@/shared/hooks/useReviews';
import type { ReviewImage } from '@/shared/types/review.types';

const ReviewThumbnail = ({ reviewId, asset, index }: { reviewId: string; asset: ReviewImage; index: number }) => {
  const thumbnail = useMyReviewThumbnail(reviewId, asset.assetId);

  return (
    <li className="flex aspect-square items-center justify-center rounded-card bg-surface-muted p-2">
      {thumbnail.failed ? (
        <div className="space-y-1 text-center">
          <p className="text-xs text-text-secondary" role="status">Chưa tải được ảnh</p>
          <Button aria-label={`Thử tải lại ảnh đánh giá ${index + 1}`} onClick={thumbnail.retry} size="sm" variant="muted">Thử lại</Button>
        </div>
      ) : thumbnail.url ? (
        <img
          alt={`Ảnh đánh giá ${index + 1}`}
          className="max-h-full max-w-full object-contain"
          height={asset.height}
          onError={thumbnail.fail}
          src={thumbnail.url}
          width={asset.width}
        />
      ) : (
        <p className="text-xs text-text-secondary" role="status">Đang tải ảnh…</p>
      )}
    </li>
  );
};

const Gallery = ({ reviewId }: { reviewId: string }) => {
  const imagesQuery = useMyReviewImages(reviewId);

  if (imagesQuery.isPending) {
    return <p className="text-sm text-text-secondary" role="status">Đang tải ảnh đính kèm…</p>;
  }
  if (imagesQuery.isError) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-danger" role="alert">Chưa tải được danh sách ảnh.</p>
        <Button onClick={() => void imagesQuery.refetch()} size="sm" variant="muted">Thử lại</Button>
      </div>
    );
  }
  if (imagesQuery.data.length === 0) {
    return <p className="text-sm text-text-secondary">Hiện không có ảnh đính kèm.</p>;
  }

  return (
    <ul className="grid max-w-xl grid-cols-2 gap-2 sm:grid-cols-4">
      {imagesQuery.data.map((asset, index) => (
        <ReviewThumbnail asset={asset} index={index} key={asset.assetId} reviewId={reviewId} />
      ))}
    </ul>
  );
};

export const MyReviewImages = ({ reviewId, count }: { reviewId: string; count: number }) => {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <div className="space-y-3">
      <Button aria-controls={id} aria-expanded={open} onClick={() => setOpen(!open)} size="sm" variant="muted">
        {open ? 'Ẩn ảnh đính kèm' : `Xem ${count} ảnh đính kèm`}
      </Button>
      <div hidden={!open} id={id}>{open ? <Gallery reviewId={reviewId} /> : null}</div>
    </div>
  );
};
