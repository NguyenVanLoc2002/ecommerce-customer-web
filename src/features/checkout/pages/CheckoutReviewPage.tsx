import { useMemo, useState } from 'react';
import { ArrowRight, CreditCard, LockKeyhole, MapPin, Package, ShieldCheck, Truck } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { routePaths, routes } from '@/constants/routes';
import { useCart } from '@/features/cart/hooks/useCart';
import { formatCheckoutDeliveryEstimate } from '@/features/checkout/lib/formatCheckoutDeliveryEstimate';
import { buildOrderPreviewFromOrder } from '@/features/checkout/lib/checkoutOrder';
import { useCheckoutAddresses, useCheckoutPricing, usePlaceOrder } from '@/features/checkout/hooks/useCheckout';
import { useCheckoutStore } from '@/features/checkout/stores/checkoutStore';
import { CheckoutCost } from '@/features/checkout/components/CheckoutCost';
import { CheckoutSummary } from '@/features/checkout/components/CheckoutSummary';
import { CheckoutFrame } from '@/features/checkout/components/CheckoutFrame';
import { CheckoutItems } from '@/features/checkout/components/CheckoutItems';
import { EmptyState } from '@/shared/components/feedback/EmptyState';
import { ErrorCard } from '@/shared/components/feedback/ErrorCard';
import { LoadingOverlay } from '@/shared/components/feedback/LoadingOverlay';
import { Container } from '@/shared/components/layout/Container';
import { PageSEO } from '@/shared/components/seo/PageSEO';
import { Button } from '@/shared/components/ui/Button';
import { buttonStyles } from '@/shared/components/ui/buttonStyles';
import { getPaymentProviderLabel } from '@/shared/lib/commerceLabels';
import { isAuthenticationError } from '@/shared/lib/authErrors';
import {
  getServiceErrorCode,
  isMutationProcessingError,
  isUncertainMutationFailure,
  shouldReuseIdempotencyKey,
} from '@/shared/lib/idempotentMutation';
import { useUiStore } from '@/shared/stores/uiStore';
import { createIdempotencyKey } from '@/shared/utils/createIdempotencyKey';
import { formatAddress } from '@/shared/utils/formatAddress';
import { formatVnd } from '@/shared/utils/formatVnd';
import { formatVatSummary } from '@/shared/utils/formatVatSummary';
import type { PlaceOrderInput } from '@/shared/types/commerce.types';
import { PAYMENT_METHODS } from '@/shared/types/enums';
import { PAYMENT_PROVIDERS } from '@/shared/types/payment.types';

const editLinkClassName =
  'checkout-review-edit text-xs font-medium text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-text-primary';
const ORDER_STATUS_UNKNOWN_MESSAGE =
  'The order may still be processing. Please check the order status again or try again later.';

type PendingCheckoutAttempt = {
  idempotencyKey: string;
  paypal: boolean;
  payload: PlaceOrderInput;
};

export const CheckoutReviewPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const addToast = useUiStore((state) => state.addToast);
  const cartQuery = useCart();
  const cart = cartQuery.data;
  const {
    canPreview,
    carrierSelectionError,
    carrierSelectionRequired,
    carriersQuery,
    checkoutPayload,
    previewError,
    previewLoading,
    previewQuery,
    previewValueOverrides,
    selectedCarrier,
    summaryTotals,
  } = useCheckoutPricing(cart);
  const addressesQuery = useCheckoutAddresses();
  const placeOrder = usePlaceOrder();
  const customerNote = useCheckoutStore((state) => state.customerNote);
  const orderPreview = useCheckoutStore((state) => state.orderPreview);
  const paymentMethod = useCheckoutStore((state) => state.paymentMethod);
  const paymentProvider = useCheckoutStore((state) => state.paymentProvider);
  const resetCheckout = useCheckoutStore((state) => state.resetCheckout);
  const selectedCarrierId = useCheckoutStore((state) => state.selectedCarrierId);
  const setCarrierSelectionError = useCheckoutStore((state) => state.setCarrierSelectionError);
  const setConfirmationOrder = useCheckoutStore((state) => state.setConfirmationOrder);
  const setOrderPreview = useCheckoutStore((state) => state.setOrderPreview);
  const setSelectedCarrierId = useCheckoutStore((state) => state.setSelectedCarrierId);
  const shippingAddressId = useCheckoutStore((state) => state.shippingAddressId);
  const voucherCode = useCheckoutStore((state) => state.voucherCode);
  const setVoucherCode = useCheckoutStore((state) => state.setVoucherCode);
  const [priceChanged, setPriceChanged] = useState(false);
  const [pendingAttempt, setPendingAttempt] = useState<PendingCheckoutAttempt | null>(null);
  const [submitStage, setSubmitStage] = useState<'placing-order' | null>(null);
  const previewErrorCode = getServiceErrorCode(previewQuery.error);
  const rejectedVoucher = Boolean(voucherCode && previewErrorCode?.startsWith('VOUCHER_'));
  const voucherErrorMessage = previewErrorCode === 'VOUCHER_EXPIRED'
    ? 'Mã ưu đãi đã hết hạn. Bỏ mã để tính lại tổng tiền.'
    : 'Mã ưu đãi không còn áp dụng được. Bỏ mã để tính lại tổng tiền.';

  const address = useMemo(
    () => addressesQuery.data?.find((item) => item.id === shippingAddressId) ?? null,
    [addressesQuery.data, shippingAddressId],
  );
  const isPaypalCheckout = paymentMethod === PAYMENT_METHODS.ONLINE && paymentProvider === PAYMENT_PROVIDERS.PAYPAL;
  const previewBlocked = canPreview && !orderPreview;
  const placeOrderDisabled =
    !address ||
    !cart ||
    cart.items.length === 0 ||
    cart.staleItemCount > 0 ||
    placeOrder.isPending ||
    carriersQuery.isLoading ||
    carriersQuery.isError ||
    (carrierSelectionRequired && !selectedCarrierId) ||
    previewLoading || previewQuery.isFetching ||
    Boolean(previewError) ||
    previewBlocked;

  const handlePlaceOrder = () => {
    if (placeOrder.isPending || (!pendingAttempt && placeOrderDisabled)) {
      return;
    }

    const attempt = pendingAttempt ?? {
      idempotencyKey: createIdempotencyKey('checkout'),
      paypal: isPaypalCheckout,
      payload: { ...checkoutPayload, confirmationToken: orderPreview?.confirmationToken },
    };

    setSubmitStage('placing-order');
    setPendingAttempt(attempt);
    setPriceChanged(false);

    placeOrder.mutate(
      {
        payload: attempt.payload,
        idempotencyKey: attempt.idempotencyKey,
      },
      {
        onSuccess: (order) => {
          setPendingAttempt(null);
          setCarrierSelectionError(null);
          setSelectedCarrierId(order.carrierId ?? '');
          setOrderPreview(buildOrderPreviewFromOrder(order));
          setConfirmationOrder(order);
          if (attempt.paypal) {
            setSubmitStage(null);
            navigate(routePaths.paymentResult(order.id, PAYMENT_PROVIDERS.PAYPAL));
            return;
          }

          setSubmitStage(null);
          navigate(routes.checkoutConfirmation);
        },
        onError: (error) => {
          setSubmitStage(null);
          const errorCode = getServiceErrorCode(error);
          const processing = isMutationProcessingError(error);
          const uncertain = isUncertainMutationFailure(error) || !errorCode;
          if (!shouldReuseIdempotencyKey(error) || (!processing && !uncertain)) {
            setPendingAttempt(null);
          }

          if (errorCode === 'CHECKOUT_PRICE_CHANGED') {
            setPriceChanged(true);
            setOrderPreview(null);
            void cartQuery.refetch();
            void previewQuery.refetch();
            return;
          }

          if (isAuthenticationError(error)) {
            addToast({
              tone: 'info',
              title: 'Please sign in to continue',
              description: 'Sign in again to place your order.',
            });
            navigate(routePaths.loginRedirect(location.pathname + location.search));
            return;
          }

          if (processing) {
            addToast({
              tone: 'info',
              title: 'Order is still processing',
              description: error instanceof Error ? error.message : ORDER_STATUS_UNKNOWN_MESSAGE,
            });
            return;
          }

          if (uncertain) {
            addToast({
              tone: 'info',
              title: 'Check the order status again',
              description: ORDER_STATUS_UNKNOWN_MESSAGE,
            });
            return;
          }

          addToast({
            tone: 'danger',
            title: 'Order placement failed',
            description: error instanceof Error ? error.message : 'Try again.',
          });
        },
      },
    );
  };

  if (pendingAttempt && !placeOrder.isPending) {
    return (
      <Container className="py-10">
        <PageSEO description="Kiểm tra trạng thái đặt hàng." noIndex path={routes.checkoutReview} title="Kiểm tra đơn hàng" />
        <section className="space-y-4 rounded-card border border-border bg-surface p-6">
          <h1 className="text-xl font-semibold">Kiểm tra trạng thái đặt hàng</h1>
          <p>Yêu cầu trước có thể đang xử lý. Kiểm tra lại yêu cầu đó để lấy kết quả.</p>
          <Button onClick={handlePlaceOrder}>Kiểm tra lại</Button>
        </section>
      </Container>
    );
  }

  if (cart?.items.length === 0 && !pendingAttempt) {
    return (
      <>
        <PageSEO description="Review address, payment, voucher preview, and order total before placing the order." noIndex path={routes.checkoutReview} title="Checkout Review" />
        <Container className="py-10">
          <EmptyState
            action={
              <Link className={buttonStyles({})} to={routes.cart}>
                Return to bag
              </Link>
            }
            className="border-border bg-surface px-6 py-16"
            description="Order review requires a valid cart snapshot."
            title="Nothing to review."
          />
        </Container>
      </>
    );
  }

  const deliveryEstimateLabel = formatCheckoutDeliveryEstimate(!previewLoading ? orderPreview?.deliveryEstimate : undefined);
  const vatLabel = formatVatSummary(!previewLoading ? orderPreview?.vatSummary : undefined);
  const orderAction = submitStage === 'placing-order'
    ? 'Đang tạo đơn…'
    : paymentMethod === PAYMENT_METHODS.ONLINE ? 'Đặt hàng và thanh toán' : 'Đặt hàng';

  return (
    <>
      <PageSEO description="Review address, payment, voucher preview, and order total before placing the order." noIndex path={routes.checkoutReview} title="Checkout Review" />
      <CheckoutFrame
        step="review"
        heading={
          <>
            <p className="checkout-kicker mb-2"><span className="md:hidden">Bước cuối</span><span className="hidden md:inline">Thanh toán an toàn</span></p>
            <h1>Xác nhận đơn hàng</h1>
            <p className="md:hidden">Kiểm tra lần cuối trước khi đặt hàng.</p>
          </>
        }
        summary={cart && summaryTotals ? (
          <div className="checkout-review-sidebar">
            <CheckoutSummary title="Tóm tắt chi phí">
              <div className="mt-4">
                <CheckoutCost
                  final
                  overrides={rejectedVoucher ? { shippingFee: 'Chờ tính lại', discountTotal: 'Mã không còn áp dụng', grandTotal: 'Chờ tính lại' } : previewValueOverrides}
                  pending={previewLoading}
                  totals={summaryTotals}
                  vatLabel={vatLabel}
                  voucherCode={voucherCode}
                />
              </div>
            </CheckoutSummary>
            <div className="checkout-review-submit">
              <Button className="checkout-next mt-5" disabled={placeOrderDisabled} fullWidth onClick={handlePlaceOrder}>
                <LockKeyhole aria-hidden="true" size={15} />
                <span>{orderAction}{!placeOrderDisabled && orderPreview ? ` (${formatVnd(orderPreview.totalAmount)})` : ''}</span>
                <ArrowRight aria-hidden="true" className="hidden shrink-0 md:block" size={15} />
              </Button>
              <div className="flex flex-wrap justify-center gap-x-4 pt-1 text-text-secondary">
                <Link className="checkout-link" to={routes.checkoutVoucher}>Quay lại mã ưu đãi</Link>
                <button className="checkout-link" onClick={() => { resetCheckout(); navigate(routes.cart); }} type="button">Quay lại giỏ hàng</button>
              </div>
            </div>
          </div>
        ) : null}
      >
        <p className="checkout-info md:!hidden"><ShieldCheck aria-hidden="true" size={17} /><span><strong className="mb-1 block text-text-primary">Kiểm định thời gian thực</strong> Hệ thống sẽ xác minh lại tồn kho, ưu đãi và phí vận chuyển trước khi tạo đơn.</span></p>
        {priceChanged || rejectedVoucher ? (
          <div className="checkout-info checkout-info--error" role="alert">
            <div className="space-y-2">
              <p className="font-semibold">{priceChanged ? 'Thông tin giá hoặc ưu đãi đã thay đổi' : 'Mã ưu đãi không còn khả dụng'}</p>
              <p>{rejectedVoucher ? voucherErrorMessage : 'Kiểm tra bảng tính giá mới và bấm đặt hàng lại để xác nhận.'}</p>
              {rejectedVoucher ? <Button size="sm" variant="secondary" onClick={() => setVoucherCode('')}>Bỏ mã và cập nhật giá</Button> : null}
            </div>
          </div>
        ) : null}
        {cartQuery.isLoading || addressesQuery.isLoading ? <LoadingOverlay className="min-h-24" inline label="Đang chuẩn bị thông tin đơn hàng…" /> : null}
        {cartQuery.isError ? <ErrorCard action={<Button onClick={() => void cartQuery.refetch()}>Thử lại</Button>} description="Hãy tải lại giỏ hàng để tiếp tục." title="Không tải được giỏ hàng" /> : null}
        {addressesQuery.isError ? <ErrorCard action={<Button onClick={() => void addressesQuery.refetch()}>Thử lại</Button>} description="Hãy tải lại sổ địa chỉ để tiếp tục." title="Không tải được địa chỉ" /> : null}
        {!addressesQuery.isPending && !addressesQuery.isError && !address ? (
          <ErrorCard action={<Button onClick={() => navigate(routes.checkoutAddress)}>Chọn địa chỉ</Button>} description="Cần có địa chỉ giao hàng trước khi đặt hàng." title="Chưa chọn địa chỉ" />
        ) : null}
        {address ? (
          <section className="checkout-panel">
            <div className="checkout-section-title">
              <h2 className="checkout-section-heading"><MapPin size={16} aria-hidden="true" /><span className="hidden md:inline">1.</span> Thông tin giao hàng</h2>
              <Link className={editLinkClassName} to={routes.checkoutAddress}>Chỉnh sửa</Link>
            </div>
            <div className="checkout-review-detail mt-3 space-y-1 text-xs leading-relaxed">
              <p><strong>{address.receiverName}</strong> <span className="text-text-secondary">· {address.phoneNumber}</span></p>
              <p className="text-text-secondary">{formatAddress(address)}</p>
            </div>
          </section>
        ) : null}
        {address ? (
          <section className="checkout-panel">
            <div className="checkout-section-title">
              <h2 className="checkout-section-heading"><Truck aria-hidden="true" size={16} /><span className="hidden md:inline">2.</span> Vận chuyển &amp; giao nhận</h2>
              <Link className={editLinkClassName} to={routes.checkoutAddress}>Thay đổi</Link>
            </div>
            <div className="checkout-info checkout-review-detail mt-3 justify-between">
              <div>
                <p className="font-semibold text-text-primary">{orderPreview?.carrierName ?? selectedCarrier?.name ?? (carriersQuery.isLoading ? 'Đang tải đơn vị vận chuyển…' : 'Chưa có đơn vị vận chuyển')}</p>
                {deliveryEstimateLabel ? <p>{deliveryEstimateLabel}</p> : null}
              </div>
              {orderPreview && !previewLoading ? <p className="shrink-0 font-semibold text-text-primary">{formatVnd(orderPreview.shippingFee)}</p> : null}
            </div>
            {carriersQuery.isError ? <Button className="mt-3" size="sm" variant="secondary" onClick={() => void carriersQuery.refetch()}>Tải lại đơn vị vận chuyển</Button> : null}
            {carrierSelectionError || (carrierSelectionRequired && !selectedCarrierId) ? <p className="mt-2 text-xs" role="status">Chọn một đơn vị vận chuyển ở bước Địa chỉ để tính tổng tiền.</p> : null}
            {previewError && !rejectedVoucher ? (
              <div className="checkout-info checkout-info--error mt-3 items-center" role="alert">
                <p>Chưa tính được phí vận chuyển và tổng tiền.</p>
                <Button className="ml-auto shrink-0" onClick={() => void previewQuery.refetch()} size="sm" variant="secondary">Tính lại</Button>
              </div>
            ) : null}
          </section>
        ) : null}
        <section className="checkout-panel">
          <div className="checkout-section-title">
            <h2 className="checkout-section-heading"><CreditCard aria-hidden="true" size={16} /><span className="hidden md:inline">3.</span> Phương thức thanh toán</h2>
            <Link className={editLinkClassName} to={routes.checkoutPayment}>Thay đổi</Link>
          </div>
          <div className="checkout-info checkout-review-detail mt-3">
            <div>
              <p className="font-semibold text-text-primary">{paymentMethod === PAYMENT_METHODS.ONLINE ? getPaymentProviderLabel(paymentProvider) : 'Thanh toán khi nhận hàng (COD)'}</p>
              {customerNote.trim() ? <p className="mt-1 break-words">Ghi chú: {customerNote}</p> : null}
            </div>
          </div>
        </section>
        {cart ? (
          <section className="checkout-panel checkout-review-items">
            <div className="checkout-section-title">
              <h2 className="checkout-section-heading">
                <Package aria-hidden="true" size={16} />
                <span className="md:hidden">Kiện hàng ({cart.totalItems} sản phẩm)</span>
                <span className="hidden md:inline">4. Sản phẩm trong kiện hàng ({cart.totalItems})</span>
              </h2>
              <Link aria-label="Chỉnh sửa giỏ hàng" className={editLinkClassName} to={routes.cart}>
                Chỉnh sửa<span className="hidden md:inline">&nbsp;giỏ hàng</span>
              </Link>
            </div>
            <div className="mt-3"><CheckoutItems items={cart.items} /></div>
          </section>
        ) : null}
      </CheckoutFrame>
      {submitStage ? <LoadingOverlay label="Đang tạo đơn…" /> : null}
    </>
  );
};

export default CheckoutReviewPage;
