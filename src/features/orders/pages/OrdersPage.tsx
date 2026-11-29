import { CalendarDays, Search } from 'lucide-react';
import { useState } from 'react';

import { routes } from '@/constants/routes';
import { useOrders } from '@/features/orders/hooks/useOrders';
import { OrderCard } from '@/shared/components/commerce/OrderCard';
import { EmptyState } from '@/shared/components/feedback/EmptyState';
import { ErrorCard } from '@/shared/components/feedback/ErrorCard';
import { LoadingOverlay } from '@/shared/components/feedback/LoadingOverlay';
import { BreadcrumbNav } from '@/shared/components/layout/BreadcrumbNav';
import { Container } from '@/shared/components/layout/Container';
import { PageSEO } from '@/shared/components/seo/PageSEO';
import { Button } from '@/shared/components/ui/Button';
import { DataPagination } from '@/shared/components/ui/DataPagination';
import { ORDER_STATUSES, type OrderStatus } from '@/shared/types/enums';
import { cn } from '@/shared/utils/cn';

type OrderFilter = 'ALL' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

const filterOptions: Array<{ key: OrderFilter; label: string; statuses?: OrderStatus[] }> = [
  { key: 'ALL', label: 'Tất cả' },
  {
    key: 'PROCESSING',
    label: 'Đang xử lý',
    statuses: [ORDER_STATUSES.PENDING, ORDER_STATUSES.AWAITING_PAYMENT, ORDER_STATUSES.CONFIRMED, ORDER_STATUSES.PROCESSING],
  },
  { key: 'SHIPPED', label: 'Đang giao hàng', statuses: [ORDER_STATUSES.SHIPPED] },
  { key: 'DELIVERED', label: 'Đã giao thành công', statuses: [ORDER_STATUSES.DELIVERED, ORDER_STATUSES.COMPLETED] },
  { key: 'CANCELLED', label: 'Đã hủy', statuses: [ORDER_STATUSES.CANCELLED] },
];

export const OrdersPage = () => {
  const [activeFilter, setActiveFilter] = useState<OrderFilter>('ALL');
  const [keyword, setKeyword] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [criteria, setCriteria] = useState({ keyword: '', createdFrom: '' });
  const [page, setPage] = useState(0);
  const ordersQuery = useOrders({
    page,
    statuses: filterOptions.find((option) => option.key === activeFilter)?.statuses,
    keyword: criteria.keyword,
    createdFrom: criteria.createdFrom,
  });
  const result = ordersQuery.data;

  return (
    <>
      <PageSEO description="Theo dõi lịch sử và trạng thái các đơn hàng của bạn." noIndex path={routes.orders} title="Đơn hàng" />
      <Container className="space-y-6 pb-16 pt-24 md:space-y-8 md:pb-24 md:pt-[104px]">
        <header className="border-b border-border pb-6">
          <BreadcrumbNav items={[{ label: 'Trang chủ', href: routes.home }, { label: 'Tài khoản', href: routes.profile }, { label: 'Danh sách đơn hàng' }]} />
          <p className="mt-7 text-xs font-semibold uppercase tracking-widest text-text-secondary">Lịch sử giao dịch và vận chuyển</p>
          <h1 className="mt-2 text-3xl font-light tracking-tight md:text-4xl">Đơn hàng của bạn</h1>
        </header>
        <div className="space-y-5">
          <div aria-label="Lọc đơn hàng theo trạng thái" className="flex flex-wrap gap-2" role="group">
            {filterOptions.map((option) => (
              <button
                aria-pressed={activeFilter === option.key}
                className={cn(
                  'min-h-11 rounded-chip px-4 py-2 text-xs font-semibold uppercase tracking-wide transition-colors',
                  activeFilter === option.key ? 'bg-text-primary text-surface' : 'bg-surface-muted text-text-secondary hover:bg-surface-soft hover:text-text-primary',
                )}
                key={option.key}
                onClick={() => {
                  setActiveFilter(option.key);
                  setPage(0);
                }}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>
          <form className="grid gap-3 rounded-card bg-surface p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]" onSubmit={(event) => {
            event.preventDefault();
            setCriteria({ keyword: keyword.trim(), createdFrom });
            setPage(0);
          }}>
            <label className="flex min-w-0 items-center gap-2 rounded-input bg-surface-soft px-3 focus-within:ring-1 focus-within:ring-outline">
              <Search aria-hidden="true" className="size-4 shrink-0 text-text-secondary" />
              <span className="sr-only">Tìm theo mã đơn hoặc tên sản phẩm</span>
              <input className="min-h-11 min-w-0 flex-1 bg-transparent text-sm focus-visible:outline-none" maxLength={100} onChange={(event) => setKeyword(event.target.value)} placeholder="Tìm theo mã đơn hoặc tên sản phẩm…" type="search" value={keyword} />
            </label>
            <label className="flex min-h-11 flex-wrap items-center gap-2 rounded-input bg-surface-soft px-3 text-sm focus-within:ring-1 focus-within:ring-outline">
              <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-text-secondary" />
              <span>Từ ngày</span>
              <input className="min-h-10 min-w-0 flex-1 bg-transparent focus-visible:outline-none" onChange={(event) => setCreatedFrom(event.target.value)} type="date" value={createdFrom} />
            </label>
            <Button className="font-semibold tracking-normal" size="sm" type="submit" variant="muted">Lọc</Button>
          </form>
        </div>
        {ordersQuery.isLoading ? <LoadingOverlay className="min-h-[320px] border-border bg-surface" inline label="Đang tải đơn hàng…" /> : null}
        {ordersQuery.isError ? (
          <ErrorCard
            action={<Button onClick={() => void ordersQuery.refetch()}>Thử lại</Button>}
            className="border-border bg-surface"
            description="Vui lòng thử tải lại lịch sử đơn hàng."
            title="Không thể tải dữ liệu đơn hàng"
          />
        ) : null}
        {result ? (
          <>
            {result.items.length === 0 ? (
              <EmptyState className="border-border bg-surface px-6 py-16" description="Thử đổi trạng thái hoặc điều kiện tìm kiếm." title="Chưa có đơn hàng nào trong mục này" />
            ) : (
              <div className="space-y-6">
                {result.items.map((order) => <OrderCard key={order.id} order={order} />)}
              </div>
            )}
            <DataPagination {...result} onChange={setPage} />
          </>
        ) : null}
      </Container>
    </>
  );
};

export default OrdersPage;
