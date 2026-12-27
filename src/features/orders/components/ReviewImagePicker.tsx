import { useEffect, useState } from 'react';

import { acceptedReviewImages } from '@/features/orders/hooks/useReviewImageUploads';
import type { useReviewImageUploads } from '@/features/orders/hooks/useReviewImageUploads';
import { Button } from '@/shared/components/ui/Button';

type ReviewImagePickerProps = {
  disabled: boolean;
  uploads: ReturnType<typeof useReviewImageUploads>;
};

const LocalPreview = ({ file }: { file: File }) => {
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return url ? (
    <img alt={`Xem trước ${file.name}`} className="size-16 shrink-0 rounded-chip object-contain" height={64} src={url} width={64} />
  ) : null;
};

export const ReviewImagePicker = ({ disabled, uploads }: ReviewImagePickerProps) => {
  const busy = disabled || uploads.isUploading;

  return (
    <section aria-label="Ảnh đính kèm" className="space-y-3">
      <label className="block text-[11px] font-bold uppercase tracking-[0.18em] text-outline" htmlFor="review-images">
        Ảnh đính kèm (tùy chọn)
      </label>
      <p className="text-xs leading-5 text-text-secondary" id="review-image-limits">
        Tối đa 8 ảnh JPEG, PNG hoặc WebP, 8 MiB mỗi ảnh. Mỗi cạnh tối đa 4.096 px, tổng tối đa 12 megapixel.
      </p>
      <input
        accept={acceptedReviewImages}
        aria-describedby="review-image-limits"
        className="block w-full text-sm text-text-secondary file:mr-3 file:min-h-11 file:rounded-chip file:border-0 file:bg-surface-muted file:px-3 file:font-semibold file:text-text-primary disabled:opacity-60"
        disabled={busy}
        id="review-images"
        multiple
        onChange={(event) => {
          uploads.addImages(Array.from(event.currentTarget.files ?? []));
          event.currentTarget.value = '';
        }}
        type="file"
      />
      {uploads.selectionError ? <p className="text-sm text-danger" role="alert">{uploads.selectionError}</p> : null}
      {uploads.images.length > 0 ? (
        <ul className="space-y-2">
          {uploads.images.map((image) => (
            <li className="flex min-w-0 flex-wrap items-center gap-3 rounded-card bg-surface-muted p-3" key={image.id}>
              <LocalPreview file={image.file} />
              <div className="min-w-0 flex-1 break-words text-sm">
                <p>{image.file.name}</p>
                {image.status === 'failed' ? <p className="text-danger" role="alert">{image.message}</p> : (
                  <p className="text-xs text-text-secondary" role="status">
                    {image.status === 'ready' ? 'Đã tải lên' : 'Đang tải ảnh…'}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {image.status === 'failed' ? (
                  <Button aria-label={`Thử tải lại ${image.file.name}`} disabled={busy} onClick={() => uploads.retryImage(image)} size="sm" variant="muted">
                    Thử lại
                  </Button>
                ) : null}
                <Button aria-label={`Bỏ ảnh ${image.file.name}`} disabled={busy} onClick={() => uploads.removeImage(image.id)} size="sm" variant="muted">
                  Bỏ ảnh
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {uploads.hasFailed ? <p className="text-xs text-text-secondary">Thử tải lại hoặc bỏ ảnh lỗi để gửi đánh giá.</p> : null}
    </section>
  );
};
