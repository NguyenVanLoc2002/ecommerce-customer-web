import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, CircleAlert, Hourglass, Info } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { queryKeys } from '@/constants/queryKeys';
import { routePaths, routes } from '@/constants/routes';
import { useCheckoutStore } from '@/features/checkout/stores/checkoutStore';
import { CheckoutCost } from '@/features/checkout/components/CheckoutCost';
import { CheckoutItems } from '@/features/checkout/components/CheckoutItems';
import { getCustomerOrder } from '@/shared/services/getCustomerOrder';
import { EmptyState } from '@/shared/components/feedback/EmptyState';
import { Container } from '@/shared/components/layout/Container';
import { JsonLd } from '@/shared/components/seo/JsonLd';
import { PageSEO } from '@/shared/components/seo/PageSEO';
import { Button } from '@/shared/components/ui/Button';
import { buttonStyles } from '@/shared/components/ui/buttonStyles';
import { getPaymentProviderLabel } from '@/shared/lib/commerceLabels';
import { canStartOrRetryOnlinePayment, getCancelledPaidMessage, getCheckoutHoldMessage } from '@/shared/lib/orderPaymentLifecycle';
import { useUiStore } from '@/shared/stores/uiStore';
import { ORDER_STATUSES, PAYMENT_METHODS, type OrderStatus } from '@/shared/types/enums';
import { PAYMENT_PROVIDERS, PAYMENT_STATUSES } from '@/shared/types/payment.types';
import { formatCheckoutDeliveryEstimate } from '@/features/checkout/lib/formatCheckoutDeliveryEstimate';
import { formatAddress } from '@/shared/utils/formatAddress';
import { formatDate } from '@/shared/utils/formatDate';

const statusLabels: Record<OrderStatus, string> = {
  PENDING: 'Chờ xác nhận',
  AWAITING_PAYMENT: 'Chờ thanh toán',
  CONFIRMED: 'Đã xác nhận',
  PROCESSING: 'Đang xử lý',
  SHIPPED: 'Đang giao',
  DELIVERED: 'Đã giao',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
};

const paymentStatusLabels = new Map<string, string>([
  [PAYMENT_STATUSES.PENDING, 'Chờ thanh toán'],
  [PAYMENT_STATUSES.INITIATED, 'Đã khởi tạo thanh toán'],
  [PAYMENT_STATUSES.PROCESSING, 'Đang xử lý thanh toán'],
  [PAYMENT_STATUSES.PAID, 'Đã thanh toán'],
  [PAYMENT_STATUSES.FAILED, 'Thanh toán thất bại'],
  [PAYMENT_STATUSES.CANCELLED, 'Thanh toán đã hủy'],
  [PAYMENT_STATUSES.EXPIRED, 'Thanh toán đã hết hạn'],
  [PAYMENT_STATUSES.REFUNDED, 'Đã hoàn tiền'],
  [PAYMENT_STATUSES.PARTIALLY_REFUNDED, 'Đã hoàn tiền một phần'],
  ['NOT_REQUIRED', 'Không cần thanh toán'],
]);

export const CheckoutConfirmationPage = () => {
  const navigate = useNavigate();
  const addToast = useUiStore((state) => state.addToast);
  const snapshot = useCheckoutStore((state) => state.confirmationOrder);
  const orderId = snapshot?.id ?? '';
  const verifyOnline = Boolean(orderId && snapshot?.paymentMethod === PAYMENT_METHODS.ONLINE);
  const orderQuery = useQuery({
    queryKey: queryKeys.orders.detail(orderId),
    queryFn: () => getCustomerOrder(orderId),
    enabled: verifyOnline,
    refetchOnMount: 'always',
    retry: false,
  });
  const confirmationOrder = orderQuery.data ?? snapshot;
  const verificationFailed = verifyOnline && orderQuery.isError;
  const checkingStatus = verifyOnline && !verificationFailed && (orderQuery.isPending || orderQuery.isFetching);
  const paymentProvider = useCheckoutStore((state) => state.paymentProvider);
  const resetCheckout = useCheckoutStore((state) => state.resetCheckout);
  const [copied, setCopied] = useState(false);
  const lifecycle = confirmationOrder
    ? {
        orderStatus: confirmationOrder.status,
        paymentMethod: confirmationOrder.paymentMethod,
        orderPaymentStatus: confirmationOrder.paymentStatus,
      }
    : null;
  const requiresOnlinePayment = lifecycle && orderQuery.isSuccess && !orderQuery.isFetching && canStartOrRetryOnlinePayment(lifecycle);

  if (!confirmationOrder) {
    return (
      <>
        <PageSEO description="Order placed successfully. Review the confirmation details and continue to order history." noIndex path={routes.checkoutConfirmation} title="Order Confirmation" />
        <Container className="mx-auto max-w-5xl px-5 py-10 md:px-12 md:py-14">
          <EmptyState
            action={
              <Link className={buttonStyles({})} to={routes.orders}>
                Xem đơn hàng
              </Link>
            }
            className="border-border bg-surface px-6 py-16"
            description="Đơn hàng sẽ xuất hiện ở đây sau khi hệ thống xác nhận tạo đơn thành công."
            title="Chưa có đơn hàng để xác nhận"
          />
        </Container>
      </>
    );
  }

  const status = confirmationOrder.status;
  const isCancelled = status === ORDER_STATUSES.CANCELLED;
  const cancelledPaidMessage = lifecycle ? getCancelledPaidMessage(lifecycle) : null;
  const awaitingOrderUpdate = status === ORDER_STATUSES.AWAITING_PAYMENT && confirmationOrder.paymentStatus === PAYMENT_STATUSES.PAID;
  const holdMessage = awaitingOrderUpdate
    ? 'Hệ thống đã ghi nhận thanh toán và đang cập nhật trạng thái đơn hàng.'
    : lifecycle ? getCheckoutHoldMessage(lifecycle) : null;
  const providerLabel = getPaymentProviderLabel(paymentProvider);
  const paymentLabel = confirmationOrder.paymentMethod === PAYMENT_METHODS.ONLINE
    ? providerLabel : confirmationOrder.paymentMethod === PAYMENT_METHODS.COD ? 'Thanh toán khi nhận hàng (COD)' : 'Đơn đổi hàng';
  const paymentStatusLabel = !checkingStatus && !verificationFailed && confirmationOrder.paymentStatus
    ? paymentStatusLabels.get(confirmationOrder.paymentStatus) : undefined;
  const currentStatusLabel = verificationFailed ? 'Chưa xác minh' : checkingStatus ? 'Đang kiểm tra'
    : awaitingOrderUpdate ? 'Chờ cập nhật đơn' : statusLabels[status];
  const title = verificationFailed || checkingStatus ? 'Kiểm tra trạng thái đơn hàng' : isCancelled
    ? cancelledPaidMessage ? 'Đã ghi nhận thanh toán, đơn đã hủy' : 'Đơn hàng đã hủy'
    : awaitingOrderUpdate ? 'Đã ghi nhận thanh toán'
      : status === ORDER_STATUSES.PENDING || status === ORDER_STATUSES.AWAITING_PAYMENT
        ? 'Đơn hàng đã được tạo thành công' : 'Trạng thái đơn hàng đã cập nhật';
  const StatusIcon = verificationFailed || isCancelled ? CircleAlert : checkingStatus || requiresOnlinePayment ? Hourglass : Check;
  const address = confirmationOrder.shippingAddress;
  const deliveryEstimateLabel = formatCheckoutDeliveryEstimate(confirmationOrder.deliveryEstimate);

  return (
    <>
      <PageSEO description="Review the order confirmation, delivery and payment status." noIndex path={routes.checkoutConfirmation} title="Order Confirmation" />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Order',
          orderNumber: confirmationOrder.code,
          orderStatus: confirmationOrder.status,
          priceCurrency: 'VND',
          price: confirmationOrder.grandTotal,
          acceptedOffer: confirmationOrder.items.map((item) => ({
            '@type': 'Offer',
            itemOffered: {
              '@type': 'Product',
              name: item.productName,
              image: item.primaryImage.src,
            },
            price: item.unitPrice,
            priceCurrency: 'VND',
            eligibleQuantity: {
              '@type': 'QuantitativeValue',
              value: item.quantity,
            },
          })),
        }}
      />
      <div className="checkout-confirmation">
        <span className="checkout-chip checkout-confirmation-mobile-status uppercase md:!hidden">{currentStatusLabel}</span>
        <section className="checkout-confirmation-hero">
          <div className="checkout-confirmation-icon"><StatusIcon aria-hidden="true" size={26} /></div>
          <p className="checkout-kicker">Fashion Shop · Xác nhận đơn</p>
          <h1>{title}</h1>
          <div className="checkout-confirmation-meta">
            <span className="text-xs text-text-secondary">Mã đơn hàng:</span>
            <button
              aria-label={copied ? 'Đã sao chép mã đơn hàng' : `Sao chép mã đơn hàng ${confirmationOrder.code}`}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(confirmationOrder.code);
                  setCopied(true);
                } catch {
                  addToast({ tone: 'danger', title: 'Không sao chép được', description: 'Trình duyệt không cho phép truy cập bộ nhớ tạm.' });
                }
              }}
              type="button"
            >
              {copied ? 'Đã sao chép' : confirmationOrder.code}
            </button>
            <span className="checkout-chip">{requiresOnlinePayment ? currentStatusLabel + ' qua ' + providerLabel : currentStatusLabel}</span>
          </div>
          {checkingStatus ? <p className="checkout-info text-left" role="status"><Hourglass size={16} aria-hidden="true" /> Đang kiểm tra tình trạng thanh toán…</p> : null}
          {verificationFailed ? (
            <div className="checkout-info checkout-info--error text-left" role="alert">
              <CircleAlert size={16} aria-hidden="true" />
              <p>Chưa tải được trạng thái mới nhất của đơn hàng.</p>
              <button className="checkout-link ml-auto shrink-0 underline" onClick={() => void orderQuery.refetch()} type="button">Thử lại</button>
            </div>
          ) : null}
          {!verificationFailed && !checkingStatus && (holdMessage || cancelledPaidMessage) ? (
            <div className="checkout-info text-left">
              <Info aria-hidden="true" size={16} />
              <div className="space-y-2">
                <p className="font-semibold text-text-primary">{requiresOnlinePayment ? `Quy trình xác nhận giao dịch ${providerLabel}` : 'Trạng thái đơn hàng'}</p>
                {requiresOnlinePayment ? <p>Mở cổng thanh toán để hoàn tất giao dịch. Trạng thái thanh toán sẽ được cập nhật khi hệ thống nhận kết quả.</p> : null}
                <p>{cancelledPaidMessage ?? holdMessage}</p>
              </div>
            </div>
          ) : null}
          <div className="checkout-confirmation-actions">
            {requiresOnlinePayment ? (
              <Button className="checkout-next" onClick={() => navigate(routePaths.paymentResult(confirmationOrder.id, paymentProvider))}>
                {paymentProvider === PAYMENT_PROVIDERS.MOCK ? 'Tiếp tục với Mock payment' : `Mở cổng thanh toán ${providerLabel}`} <ArrowRight size={16} aria-hidden="true" />
              </Button>
            ) : null}
            <Link className={buttonStyles({ className: 'checkout-next checkout-confirmation-detail-action', variant: 'secondary' })} to={routePaths.orderDetail(confirmationOrder.id)}>
              Xem chi tiết đơn hàng
            </Link>
          </div>
          <button className="checkout-link mt-2 text-text-secondary" onClick={() => { resetCheckout(); navigate(routes.home); }} type="button">
            Tiếp tục mua sắm tại cửa hàng <ArrowRight aria-hidden="true" size={13} />
          </button>
        </section>
        <div className="checkout-confirmation-details">
          <div className="checkout-section-title max-md:!hidden">
            <h2>Tóm tắt đơn hàng</h2><p className="text-xs text-text-secondary">Ngày tạo: {formatDate(confirmationOrder.createdAt)}</p>
          </div>
          {confirmationOrder.items.length ? (
            <section className="checkout-panel checkout-confirmation-items order-first md:order-last md:bg-transparent md:p-0">
              <div className="checkout-section-title mb-3"><h2>Kiện hàng tóm tắt</h2><span className="text-xs text-text-secondary">{confirmationOrder.totalItems} sản phẩm</span></div>
              <CheckoutItems items={confirmationOrder.items} />
            </section>
          ) : null}
          <section className="checkout-panel checkout-confirmation-information md:bg-transparent md:p-0">
            <h2 className="checkout-section-heading mb-3 border-b border-border pb-3 md:border-0 md:pb-0">Thông tin đặt hàng</h2>
            <dl className="checkout-confirmation-data">
              <div><dt>Người nhận</dt><dd>{address.receiverName}<span className="text-text-secondary">{address.phoneNumber}</span></dd></div>
              <div><dt>Địa chỉ nhận</dt><dd>{formatAddress(address)}</dd></div>
              {confirmationOrder.carrierName ? <div><dt>Vận chuyển</dt><dd>{confirmationOrder.carrierName}{deliveryEstimateLabel ? <span className="text-text-secondary">{deliveryEstimateLabel}</span> : null}</dd></div> : null}
              <div className="md:!hidden"><dt>Phương thức</dt><dd>{paymentLabel}</dd></div>
              {paymentStatusLabel ? <div><dt>Trạng thái thanh toán</dt><dd>{paymentStatusLabel}</dd></div> : null}
            </dl>
            <div className="mt-3 md:hidden"><CheckoutCost final totalOnly totals={confirmationOrder} /></div>
          </section>
          <section className="checkout-panel hidden md:block">
            <p className="mb-3 text-xs font-semibold">Phương thức: {paymentLabel}</p>
            <CheckoutCost final totals={confirmationOrder} voucherCode={confirmationOrder.voucherCode} />
          </section>
        </div>
      </div>
    </>
  );
};

export default CheckoutConfirmationPage;
