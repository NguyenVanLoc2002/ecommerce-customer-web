import { useState } from 'react';
import { Bell, CheckCheck, ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';

import { routes } from '@/constants/routes';
import { EmptyState } from '@/shared/components/feedback/EmptyState';
import { ErrorCard } from '@/shared/components/feedback/ErrorCard';
import { Container } from '@/shared/components/layout/Container';
import { PageSEO } from '@/shared/components/seo/PageSEO';
import { Button } from '@/shared/components/ui/Button';
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications, useUnreadNotificationCount } from '@/shared/hooks/useNotifications';
import { cn } from '@/shared/utils/cn';
import { NotificationRow } from '../components/NotificationRow';
import { NotificationShipmentSummary } from '../components/NotificationShipmentSummary';
import { categories, getCategory, getNotificationOrderId, groupNotifications, type Category } from '../notificationPresentation';

const filters: { key: 'all' | Category; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'order', label: categories.order.label },
  { key: 'payment', label: categories.payment.label },
  { key: 'shipping', label: categories.shipping.label },
  { key: 'promo', label: categories.promo.label },
  { key: 'security', label: categories.security.label },
];

export const NotificationsPage = () => {
  const notificationsQuery = useNotifications();
  const unreadQuery = useUnreadNotificationCount();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const [activeFilter, setActiveFilter] = useState<'all' | Category>('all');
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [feedback, setFeedback] = useState<{ error?: boolean; message: string }>();
  const notificationsById = new Map(
    notificationsQuery.data?.pages.flatMap(({ items }) => items.map((item) => [item.id, item] as const)),
  );
  const notifications = [...notificationsById.values()];
  const categoryCounts = new Map<Category, number>();
  for (const item of notifications) {
    const category = getCategory(item.type);
    if (category) categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1);
  }
  const shippingNotification = notifications.find((item) =>
    getCategory(item.type) === 'shipping' && getNotificationOrderId(item),
  );
  const shipmentOrderId = shippingNotification ? getNotificationOrderId(shippingNotification) : undefined;
  const unreadCount = unreadQuery.data ?? notifications.filter(({ read }) => !read).length;
  const busy = markRead.isPending || markAllRead.isPending;
  const loadingMore = notificationsQuery.isFetchingNextPage;
  const initialError = notificationsQuery.isLoadingError;
  const groups = groupNotifications(notifications.filter((item) =>
    (activeFilter === 'all' || getCategory(item.type) === activeFilter)
    && (!onlyUnread || !item.read || (markRead.isPending && markRead.variables === item.id)),
  ));

  const markAsRead = (id?: string) => {
    if (busy || loadingMore) return;
    setFeedback(undefined);
    if (id !== undefined) {
      markRead.mutate(id, {
        onSuccess: () => setFeedback({ message: 'Đã đánh dấu thông báo là đã đọc.' }),
        onError: () => setFeedback({ error: true, message: 'Không thể đánh dấu thông báo. Vui lòng thử lại.' }),
      });
    } else {
      markAllRead.mutate(undefined, {
        onSuccess: () => setFeedback({ message: 'Đã đánh dấu tất cả thông báo là đã đọc.' }),
        onError: () => setFeedback({ error: true, message: 'Không thể đánh dấu tất cả thông báo. Vui lòng thử lại.' }),
      });
    }
  };

  return (
    <>
      <PageSEO description="Cập nhật đơn hàng, thanh toán, vận chuyển và tài khoản Fashion Shop." noIndex path={routes.notifications} title="Trung tâm thông báo" />
      <div className="bg-surface-muted pt-[72px] lg:pt-20">
        <Container>
          <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-2 py-4 text-xs text-text-secondary">
            <Link className="hover:underline" to={routes.home}>Trang chủ</Link>
            <span aria-hidden="true">/</span>
            <Link className="hover:underline" to={routes.profile}>Tài khoản</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="font-medium text-text-primary">Trung tâm thông báo</span>
          </nav>
        </Container>
      </div>
      <Container className="space-y-7 pb-16 pt-8 lg:space-y-10 lg:pb-24 lg:pt-20">
        <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl space-y-2">
            <h1 className="text-[28px] font-semibold leading-tight tracking-tight lg:text-4xl">
              <span className="lg:hidden">Thông báo</span>
              <span className="hidden lg:inline">Trung tâm thông báo</span>
            </h1>
            <p className="text-sm leading-relaxed text-text-secondary lg:text-base">
              <span className="lg:hidden">Đơn hàng, thanh toán, giao hàng và tài khoản.</span>
              <span className="hidden lg:inline">Cập nhật về đơn hàng, thanh toán, vận chuyển và tài khoản của bạn.</span>
            </p>
          </div>
          <Button
            className="self-start !px-5 !text-xs !tracking-wide lg:self-end lg:uppercase"
            disabled={busy || loadingMore || unreadCount === 0 || notificationsQuery.isLoading || initialError}
            loading={markAllRead.isPending}
            onClick={() => markAsRead()}
            variant="muted"
          >
            {!markAllRead.isPending ? <CheckCheck aria-hidden="true" className="size-4" /> : null}
            {markAllRead.isPending ? 'Đang đánh dấu…' : 'Đánh dấu đã đọc tất cả'}
          </Button>
        </header>

        <div className="flex flex-col gap-2 rounded-card bg-surface px-3 py-2.5 lg:flex-row lg:items-center lg:justify-between lg:px-4">
          <h2 className="px-2 pt-1 text-base font-medium lg:hidden">Bộ lọc</h2>
          <div aria-label="Loại thông báo" className="flex flex-wrap gap-x-1 gap-y-0.5" role="group">
            {filters.map(({ key, label }) => (
              <button
                aria-pressed={activeFilter === key}
                className={cn('inline-flex min-h-11 items-center gap-2 rounded-button px-2.5 text-[11px] font-medium uppercase tracking-wide transition-colors lg:px-3.5',
                  activeFilter === key ? 'bg-text-primary text-surface' : 'bg-surface-soft text-text-secondary hover:bg-surface-muted hover:text-text-primary lg:bg-transparent')}
                key={key}
                onClick={() => setActiveFilter(key)}
                type="button"
              >
                {label}
                {notificationsQuery.isSuccess && !notificationsQuery.hasNextPage ? (
                  <span aria-hidden="true" className={cn('hidden min-w-4 rounded-chip px-1 text-[10px] lg:inline', activeFilter === key ? 'bg-surface/15' : 'bg-surface-soft')}>
                    {key === 'all' ? notifications.length : categoryCounts.get(key) ?? 0}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 px-2 text-xs font-medium">
            <input checked={onlyUnread} className="size-4 accent-brand-primary" onChange={(event) => setOnlyUnread(event.target.checked)} type="checkbox" />
            Chỉ hiện chưa đọc
            <span className="rounded-chip bg-brand-subtle px-2 py-0.5 text-brand-primary">{unreadCount}</span>
          </label>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-7">
            <p className={feedback && !feedback.error ? 'rounded-card border border-border bg-brand-subtle px-4 py-3 text-sm text-brand-primary' : 'sr-only'} role="status">
              {feedback && !feedback.error ? feedback.message : null}
            </p>
            {feedback?.error ? <p className="rounded-card border border-danger/30 bg-surface px-4 py-3 text-sm text-danger" role="alert">{feedback.message}</p> : null}

            {notificationsQuery.isLoading ? (
              <div className="space-y-3" role="status">
                <span className="sr-only">Đang tải thông báo</span>
                {[1, 2, 3].map((row) => (
                  <div aria-hidden="true" className="flex gap-4 rounded-card border-s-4 border-surface-soft bg-surface p-5 motion-safe:animate-pulse" key={row}>
                    <div className="size-10 shrink-0 rounded-full bg-surface-soft" />
                    <div className="flex-1 space-y-3 py-1">
                      <div className="h-3 w-24 rounded-chip bg-surface-soft" />
                      <div className="h-4 w-2/3 rounded-chip bg-surface-soft" />
                      <div className="h-3 w-full rounded-chip bg-surface-muted" />
                    </div>
                  </div>
                ))}
              </div>
            ) : initialError ? (
              <ErrorCard
                action={<Button loading={notificationsQuery.isFetching} onClick={() => void notificationsQuery.refetch()}>Thử lại</Button>}
                className="rounded-feature"
                description="Vui lòng kiểm tra kết nối và thử lại."
                title="Không thể tải thông báo"
              />
            ) : groups.length === 0 ? (
              <div className="relative">
                <Bell aria-hidden="true" className="absolute left-1/2 top-6 size-6 -translate-x-1/2 text-brand-primary" />
                <EmptyState
                  className="rounded-feature pt-16"
                  description={notificationsQuery.hasNextPage
                    ? 'Hãy tải thêm thông báo hoặc thử bộ lọc khác.'
                    : notifications.length === 0
                      ? 'Cập nhật về đơn hàng và tài khoản sẽ xuất hiện tại đây.'
                      : 'Hãy chọn bộ lọc khác để xem thêm thông báo.'}
                  title={notifications.length === 0 && !notificationsQuery.hasNextPage ? 'Bạn chưa có thông báo' : 'Không có thông báo phù hợp'}
                />
              </div>
            ) : (
              groups.map(({ label, items }) => (
                <section aria-label={label} className="space-y-2.5" key={label}>
                  <div className="flex items-center justify-between gap-3 px-1 text-text-secondary">
                    <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em]">
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-primary" />{label}
                    </h2>
                    <span className="text-xs">{items.length} thông báo</span>
                  </div>
                  {items.map((notification) => (
                    <NotificationRow
                      busy={busy || loadingMore}
                      key={notification.id}
                      marking={markRead.isPending && markRead.variables === notification.id}
                      notification={notification}
                      onMarkRead={markAsRead}
                    />
                  ))}
                </section>
              ))
            )}
            {notificationsQuery.hasNextPage ? (
              <div className="flex flex-col items-center gap-2">
                {notificationsQuery.isFetchNextPageError ? (
                  <p className="text-sm text-danger" role="alert">Không thể tải thêm thông báo.</p>
                ) : null}
                <Button
                  disabled={busy || notificationsQuery.isFetching}
                  loading={loadingMore}
                  onClick={() => void notificationsQuery.fetchNextPage({ cancelRefetch: false })}
                  variant="muted"
                >
                  {loadingMore ? 'Đang tải thêm…' : notificationsQuery.isFetchNextPageError ? 'Thử tải lại' : 'Tải thêm thông báo'}
                  {!loadingMore ? <ChevronDown aria-hidden="true" className="size-4" /> : null}
                </Button>
              </div>
            ) : null}
          </div>
          {shipmentOrderId ? <NotificationShipmentSummary orderId={shipmentOrderId} /> : null}
        </div>
      </Container>
    </>
  );
};

export default NotificationsPage;
