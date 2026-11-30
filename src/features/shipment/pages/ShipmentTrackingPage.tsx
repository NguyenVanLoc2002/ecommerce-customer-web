import { ArrowUpRight, Copy, Package, Truck } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';

import { routePaths, routes } from '@/constants/routes';
import { ShipmentProgressBar } from '@/features/shipment/components/ShipmentProgressBar';
import { ShipmentTimeline } from '@/features/shipment/components/ShipmentTimeline';
import { SkeletonTimeline } from '@/features/shipment/components/SkeletonTimeline';
import { ShipmentAlertBanner } from '@/shared/components/commerce/ShipmentAlertBanner';
import { useCustomerOrder } from '@/shared/hooks/useCustomerOrder';
import { useShipmentByOrderId } from '@/shared/hooks/useShipment';
import { getCarrierTrackingUrl, getShipmentAttention, hasShipmentErrorCode, shipmentAttentionLabels, shipmentStatusLabels } from '@/shared/lib/shipmentTracking';
import type { ShipmentStatus } from '@/shared/types/shipment.types';
import { EmptyState } from '@/shared/components/feedback/EmptyState';
import { ErrorCard } from '@/shared/components/feedback/ErrorCard';
import { BreadcrumbNav } from '@/shared/components/layout/BreadcrumbNav';
import { Container } from '@/shared/components/layout/Container';
import { PageSEO } from '@/shared/components/seo/PageSEO';
import { Button } from '@/shared/components/ui/Button';
import { buttonStyles } from '@/shared/components/ui/buttonStyles';
import { useUiStore } from '@/shared/stores/uiStore';
import { formatAddress } from '@/shared/utils/formatAddress';
import { formatDate } from '@/shared/utils/formatDate';
import { formatVnd } from '@/shared/utils/formatVnd';

const codeButtonClassName =
  'inline-flex max-w-full items-center break-all border border-border px-4 py-2 font-mono text-sm text-text-primary transition-colors hover:border-text-primary';

const shipmentToneClasses: Record<ShipmentStatus, string> = {
  PENDING: 'border-warning/20 bg-warning/10 text-warning',
  PICKING: 'border-info/20 bg-info/10 text-info',
  IN_TRANSIT: 'border-info/20 bg-info/10 text-info',
  OUT_FOR_DELIVERY: 'border-info/20 bg-info/10 text-info',
  DELIVERED: 'border-success/20 bg-success/10 text-success',
  FAILED: 'border-warning/20 bg-warning/10 text-warning',
  RETURNED: 'border-danger/20 bg-danger/10 text-danger',
};

export const ShipmentTrackingPage = () => {
  const { orderId = '' } = useParams();
  const shipmentQuery = useShipmentByOrderId(orderId);
  const addToast = useUiStore((state) => state.addToast);
  const shipment = shipmentQuery.isSuccess ? shipmentQuery.data : null;
  const attention = shipment ? getShipmentAttention(shipment) : null;
  const trackingNumber = shipment?.trackingNumber?.trim();
  const trackingUrl = getCarrierTrackingUrl(shipment?.providerTrackingUrl);
  const isOrderMissing = hasShipmentErrorCode(shipmentQuery.error, 'ORDER_NOT_FOUND');
  const parcelQuery = useCustomerOrder(orderId, Boolean(shipment));
  const parcel = parcelQuery.isSuccess ? parcelQuery.data : undefined;
  const deliveryDate = shipment?.deliveredAt ?? shipment?.estimatedDeliveryDate;

  const copyCode = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      addToast({
        tone: 'success',
        title: 'Copied',
        description: `${label} copied to clipboard.`,
      });
    } catch {
      addToast({
        tone: 'danger',
        title: 'Copy failed',
        description: 'Clipboard access is unavailable in this browser context.',
      });
    }
  };

  return (
    <>
      <PageSEO description="Track the current shipment timeline and delivery progress for your order." noIndex path={routePaths.orderTracking(orderId || 'order')} title="Shipment Tracking" />
      <Container className="space-y-6 pb-16 pt-24 md:space-y-8 md:pb-20 md:pt-[104px]">
        <BreadcrumbNav items={[
          { label: 'Trang chủ', href: routes.home },
          { label: 'Tài khoản', href: routes.profile },
          { label: 'Đơn hàng', href: routes.orders },
          ...(isOrderMissing ? [] : [{ label: shipment?.orderCode ?? 'Chi tiết đơn', href: routePaths.orderDetail(orderId) }]),
          { label: 'Theo dõi vận đơn' },
        ]} />
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
          <div>
            {shipment ? (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-2 rounded-chip border px-2 py-1 text-xs ${attention === 'CARRIER_CANCELLED' ? shipmentToneClasses.RETURNED : shipmentToneClasses[shipment.status] ?? 'border-border text-text-secondary'}`}>
                  <Truck aria-hidden="true" className="size-4 shrink-0" />
                  {attention ? shipmentAttentionLabels[attention] : shipmentStatusLabels[shipment.status] ?? 'Đang cập nhật'}
                </span>
              </div>
            ) : null}
            <h1 className="break-words text-2xl font-light tracking-tight md:text-3xl">
              Theo dõi hành trình đơn hàng{shipment?.orderCode ? ' #' + shipment.orderCode : ''}
            </h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link className={buttonStyles({ variant: 'secondary' })} to={isOrderMissing ? routes.orders : routePaths.orderDetail(orderId)}>
              {isOrderMissing ? 'Về danh sách đơn hàng' : 'Xem chi tiết đơn hàng'}
            </Link>
            {trackingNumber ? (
              <Button className="tracking-normal" onClick={() => void copyCode(trackingNumber, 'Mã theo dõi')} size="sm" variant="muted">
                <Copy aria-hidden="true" className="size-4 shrink-0" />Sao chép mã
              </Button>
            ) : null}
            {trackingUrl ? (
              <a className={buttonStyles({ variant: 'dark', size: 'sm', className: 'tracking-normal' })} href={trackingUrl} rel="noopener noreferrer" target="_blank">
                Tra cứu tại đơn vị vận chuyển <ArrowUpRight aria-hidden="true" className="ml-2 size-4" />
              </a>
            ) : null}
          </div>
        </header>

        {shipmentQuery.isLoading ? <div aria-label="Đang tải vận đơn" role="status"><SkeletonTimeline /></div> : null}
        {shipmentQuery.isError && !isOrderMissing ? (
          <ErrorCard
            action={<Button disabled={shipmentQuery.isFetching} onClick={() => void shipmentQuery.refetch()}>Thử lại</Button>}
            className="border-border bg-surface"
            description="Hãy thử tải lại thông tin vận chuyển của đơn hàng."
            title="Chưa tải được vận đơn"
          />
        ) : null}
        {shipmentQuery.isError && isOrderMissing ? (
          <EmptyState
            className="border-border bg-surface px-6 py-16"
            description="Hãy chọn một đơn từ danh sách đơn hàng của bạn."
            title="Không tìm thấy đơn hàng."
          />
        ) : null}
        {shipmentQuery.isSuccess && shipmentQuery.data === null ? (
          <EmptyState
            className="border-border bg-surface px-6 py-16"
            description="Thông tin theo dõi sẽ xuất hiện khi vận đơn được tạo."
            title="Chưa tạo vận đơn."
          />
        ) : null}

        {shipment ? (
          <div className="space-y-8">
            <ShipmentAlertBanner shipment={shipment} showDelay />
            <div className="grid gap-4 md:grid-cols-3 md:gap-6">
              <section className="space-y-2 rounded-card bg-surface p-5 shadow-subtle md:p-6">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                  {attention ? 'Phí vận chuyển' : shipment.deliveredAt ? 'Đã giao' : 'Dự kiến giao hàng'}
                </h2>
                {attention ? <p className="font-semibold">{formatVnd(shipment.shippingFee)}</p> : (
                  <p className="font-semibold">{deliveryDate ? formatDate(deliveryDate) : 'Đang cập nhật'}</p>
                )}
              </section>
              <div className="space-y-2 rounded-card bg-surface p-5 shadow-subtle md:p-6">
                <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Đơn vị vận chuyển</p>
                <p className="font-semibold">{shipment.carrier}</p>
                <button className={codeButtonClassName} onClick={() => void copyCode(shipment.shipmentCode, 'Mã vận đơn')} type="button">
                  <Copy aria-hidden="true" className="mr-2 size-4 shrink-0" />{shipment.shipmentCode}
                </button>
              </div>
              <section className="space-y-2 rounded-card bg-surface p-5 shadow-subtle md:p-6">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Địa chỉ giao hàng</h2>
                {parcel ? (
                  <>
                    <p className="break-words text-sm font-semibold">{parcel.shippingAddress.receiverName}</p>
                    <p className="break-words text-xs leading-5 text-text-secondary">{formatAddress(parcel.shippingAddress)}</p>
                  </>
                ) : (
                  <p className="text-sm text-text-secondary">{parcelQuery.isError ? 'Chưa tải được địa chỉ giao hàng.' : 'Đang tải địa chỉ…'}</p>
                )}
                <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Mã theo dõi</p>
                {trackingNumber ? (
                  <button className={codeButtonClassName} onClick={() => void copyCode(trackingNumber, 'Mã theo dõi')} type="button">
                    <Copy aria-hidden="true" className="mr-2 size-4 shrink-0" />{trackingNumber}
                  </button>
                ) : <p className="text-sm text-text-secondary">Chưa có mã theo dõi</p>}
              </section>
            </div>
            <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-10">
              <section aria-labelledby="shipment-timeline-heading" className="min-w-0 overflow-hidden rounded-card bg-surface shadow-subtle lg:col-span-7">
                <header className="border-b border-border px-5 py-5 md:px-8">
                  <h2 id="shipment-timeline-heading" className="text-lg font-medium">Hành trình vận chuyển</h2>
                  {shipment.events.length ? <p className="mt-1 text-xs text-text-secondary">Các mốc cập nhật từ đơn vị vận chuyển</p> : null}
                </header>
                <ShipmentTimeline shipment={shipment} />
                {!attention && shipmentStatusLabels[shipment.status] ? (
                  <div className="border-t border-border p-5 md:p-8">
                    <ShipmentProgressBar status={shipment.status} />
                  </div>
                ) : null}
              </section>
              <aside className="min-w-0 space-y-5 lg:col-span-5">
                <section className="rounded-card bg-surface p-5 shadow-subtle md:p-6">
                  <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
                    <Package aria-hidden="true" className="size-4 shrink-0" />Sản phẩm trong đơn{parcel ? ' (' + parcel.totalItems + ')' : ''}
                  </h2>
                  {parcel ? (
                    <ul className="mt-4 divide-y divide-border">
                      {parcel.items.map((item) => (
                        <li className="flex gap-3 py-3" key={item.id}>
                          <img alt={item.primaryImage.alt} className="aspect-[4/5] w-14 shrink-0 self-start rounded-chip object-cover" height={item.primaryImage.height} loading="lazy" src={item.primaryImage.src} width={item.primaryImage.width} />
                          <div className="min-w-0 flex-1 break-words text-xs leading-5">
                            <p className="font-semibold">{item.productName}</p>
                            {item.variantName ? <p className="text-text-secondary">{item.variantName}</p> : null}
                            <div className="flex flex-wrap justify-between gap-x-2">
                              <span className="text-text-secondary">SL {item.quantity}</span>
                              <span className="font-semibold">{formatVnd(item.subtotal)}</span>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {parcelQuery.isLoading ? <p className="mt-3 text-sm text-text-secondary" role="status">Đang tải sản phẩm…</p> : null}
                  {parcelQuery.isError ? (
                    <div className="mt-3 space-y-2">
                      <p className="text-sm text-text-secondary">Chưa tải được sản phẩm trong đơn.</p>
                      <Button onClick={() => void parcelQuery.refetch()} size="sm" variant="secondary">Thử tải lại sản phẩm</Button>
                    </div>
                  ) : null}
                  {!attention ? <p className="mt-3 flex flex-wrap justify-between gap-2 border-t border-border pt-3 text-sm"><span>Phí vận chuyển</span><span>{formatVnd(shipment.shippingFee)}</span></p> : null}
                </section>
                {shipment.note ? (
                  <section className="rounded bg-surface p-5 shadow-sm">
                    <h2 className="text-sm font-bold uppercase tracking-wide">Ghi chú vận chuyển</h2>
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm text-text-secondary">{shipment.note}</p>
                  </section>
                ) : null}
              </aside>
            </div>
          </div>
        ) : null}
      </Container>
    </>
  );
};

export default ShipmentTrackingPage;
