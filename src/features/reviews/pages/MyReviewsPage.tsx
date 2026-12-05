import { FileText, MessageSquareText, Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { routePaths, routes } from '@/constants/routes';
import { MyReviewImages } from '@/features/reviews/components/MyReviewImages';
import { EmptyState } from '@/shared/components/feedback/EmptyState';
import { ErrorCard } from '@/shared/components/feedback/ErrorCard';
import { LoadingOverlay } from '@/shared/components/feedback/LoadingOverlay';
import { AccountWorkspace } from '@/shared/components/layout/AccountWorkspace';
import { ReviewStatusBadge } from '@/shared/components/reviews/ReviewStatusBadge';
import { StarRatingDisplay } from '@/shared/components/reviews/StarRatingDisplay';
import { PageSEO } from '@/shared/components/seo/PageSEO';
import { Button } from '@/shared/components/ui/Button';
import { buttonStyles } from '@/shared/components/ui/buttonStyles';
import { DataPagination } from '@/shared/components/ui/DataPagination';
import { useMyRatingCounts, useMyReviews } from '@/shared/hooks/useReviews';
import { cn } from '@/shared/utils/cn';
import { formatDate } from '@/shared/utils/formatDate';

export const MyReviewsPage = () => {
  const [page, setPage] = useState(0);
  const [rating, setRating] = useState<number>();
  const myReviewsQuery = useMyReviews(page, rating);
  const ratingCountsQuery = useMyRatingCounts();
  const result = myReviewsQuery.data;
  const ratingCounts = ratingCountsQuery.data;
  const count = ratingCounts?.reduce((total, entry) => total + entry.count, 0)
    ?? (rating === undefined ? result?.totalItems : undefined);
  const average = count && ratingCounts
    ? ratingCounts.reduce((total, entry) => total + entry.rating * entry.count, 0) / count
    : null;

  return (
    <>
      <PageSEO description="Xem các nhận xét đã gửi và trạng thái duyệt." noIndex path={routes.profileReviews} title="Đánh giá của tôi" />
      <AccountWorkspace
        overview={(
          <div className="space-y-5">
            {count !== undefined ? (
              <div className="grid grid-cols-2 gap-3 sm:max-w-md">
                <div className="flex min-w-0 items-center gap-2 rounded-card bg-surface-muted p-3 sm:gap-3 sm:px-4">
                  <MessageSquareText aria-hidden="true" className="hidden size-5 shrink-0 text-brand-primary sm:block" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">Tổng số đánh giá</p>
                    <p className="font-semibold">{count} nhận xét</p>
                  </div>
                </div>
                {average !== null ? (
                  <div className="flex min-w-0 items-center gap-2 rounded-card bg-surface-muted p-3 sm:gap-3 sm:px-4">
                    <Star aria-hidden="true" className="hidden size-5 shrink-0 text-brand-primary sm:block" />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">Điểm trung bình</p>
                      <p className="font-semibold">{average.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} / 5</p>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
            {ratingCounts || rating ? (
              <div aria-label="Lọc đánh giá theo số sao" className="flex flex-wrap gap-2" role="group">
                {[undefined, 5, 4, 3, 2, 1].map((value) => {
                  const countForRating = value === undefined ? count : ratingCounts?.find((entry) => entry.rating === value)?.count ?? 0;
                  return (
                    <button
                      aria-pressed={rating === value}
                      className={cn(
                        'min-h-11 rounded-full px-4 text-xs font-semibold transition-colors',
                        rating === value ? 'bg-text-primary text-surface' : 'bg-surface-muted text-text-secondary hover:bg-surface-soft hover:text-text-primary',
                      )}
                      key={value ?? 'all'}
                      onClick={() => {
                        setRating(value);
                        setPage(0);
                      }}
                      type="button"
                    >
                      {value === undefined ? 'Tất cả' : value + ' sao'} {countForRating !== undefined ? '(' + countForRating + ')' : ''}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        )}
        description="Lịch sử nhận xét về các sản phẩm bạn đã mua."
        title="Đánh giá của tôi"
      >
        {myReviewsQuery.isLoading ? <LoadingOverlay className="min-h-56 border-border bg-surface" inline label="Đang tải đánh giá…" /> : null}
        {myReviewsQuery.isError ? (
          <ErrorCard
            action={<Button onClick={() => void myReviewsQuery.refetch()}>Thử lại</Button>}
            description="Không thể tải nhận xét đã gửi. Vui lòng thử lại."
            title="Chưa tải được đánh giá"
          />
        ) : null}
        {result ? (
          <div className="space-y-6">
            {result.items.length === 0 ? (
              <EmptyState
                action={<Link className={buttonStyles({ variant: 'secondary' })} to={routes.orders}>Xem đơn hàng</Link>}
                className="border-border bg-surface px-6 py-16"
                description={rating ? 'Hãy chọn số sao khác để xem nhận xét tương ứng.' : 'Bạn có thể đánh giá sản phẩm từ đơn hàng đã hoàn tất.'}
                title={rating ? 'Chưa có đánh giá ở mức sao này' : 'Bạn chưa có đánh giá'}
              />
            ) : result.items.map((review) => (
              <article className="space-y-5 rounded-feature bg-surface p-5 shadow-subtle transition-shadow hover:shadow-card md:p-7" key={review.id}>
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-surface-muted p-3">
                  <Link className="flex min-w-0 items-center gap-3 hover:underline" to={review.productSlug ? routePaths.productDetail(review.productSlug) : routes.products}>
                    <img alt={review.productImage.alt} className="aspect-[4/5] w-14 shrink-0 rounded-chip object-cover" height={review.productImage.height} loading="lazy" src={review.productImage.src} width={review.productImage.width} />
                    <div className="min-w-0 break-words">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">{review.brandName}</p>
                      <h2 className="mt-1 text-sm font-semibold">{review.productName}</h2>
                      {review.variantName ? <p className="mt-1 text-xs text-text-secondary">{review.variantName}</p> : null}
                    </div>
                  </Link>
                  {review.orderId ? (
                    <Link className={buttonStyles({ variant: 'muted', size: 'sm', className: 'tracking-normal' })} to={routePaths.orderDetail(review.orderId)}>
                      <FileText aria-hidden="true" className="size-4" />Xem đơn hàng
                    </Link>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-text-secondary">
                  <div className="flex flex-wrap items-center gap-3">
                    <StarRatingDisplay rating={review.rating} />
                    <span className="font-semibold text-text-primary">{review.rating} / 5</span>
                    <ReviewStatusBadge status={review.status} />
                  </div>
                  <time dateTime={review.createdAt}>Đã gửi ngày {formatDate(review.createdAt)}</time>
                </div>
                {review.comment ? <p className="whitespace-pre-wrap break-words text-sm leading-7">{review.comment}</p> : null}
                {review.mediaCount > 0 ? <MyReviewImages count={review.mediaCount} reviewId={review.id} /> : null}
              </article>
            ))}
            <DataPagination {...result} onChange={setPage} />
          </div>
        ) : null}
      </AccountWorkspace>
    </>
  );
};

export default MyReviewsPage;
