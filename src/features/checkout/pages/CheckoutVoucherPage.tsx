import { AlertCircle, ArrowLeft, ArrowRight, CircleCheck, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

import { routes } from '@/constants/routes';
import { useCart } from '@/features/cart/hooks/useCart';
import { VoucherForm } from '@/features/checkout/components/VoucherForm';
import { useCheckoutPricing } from '@/features/checkout/hooks/useCheckout';
import { useCheckoutStore } from '@/features/checkout/stores/checkoutStore';
import { CheckoutCost } from '@/features/checkout/components/CheckoutCost';
import { CheckoutSummary } from '@/features/checkout/components/CheckoutSummary';
import { CheckoutFrame } from '@/features/checkout/components/CheckoutFrame';
import { CheckoutItems } from '@/features/checkout/components/CheckoutItems';
import { ErrorCard } from '@/shared/components/feedback/ErrorCard';
import { EmptyState } from '@/shared/components/feedback/EmptyState';
import { LoadingOverlay } from '@/shared/components/feedback/LoadingOverlay';
import { Container } from '@/shared/components/layout/Container';
import { PageSEO } from '@/shared/components/seo/PageSEO';
import { Button } from '@/shared/components/ui/Button';
import { buttonStyles } from '@/shared/components/ui/buttonStyles';
import { getServiceErrorCode } from '@/shared/lib/idempotentMutation';
import { formatVatSummary } from '@/shared/utils/formatVatSummary';
import { formatVnd } from '@/shared/utils/formatVnd';

export const CheckoutVoucherPage = () => {
  const navigate = useNavigate();
  const cartQuery = useCart();
  const cart = cartQuery.data;
  const {
    carrierSelectionError,
    carrierSelectionRequired,
    carriersQuery,
    previewError,
    previewLoading,
    previewValueOverrides,
    previewQuery,
    summaryTotals,
  } = useCheckoutPricing(cart);
  const voucherCode = useCheckoutStore((state) => state.voucherCode);
  const orderPreview = useCheckoutStore((state) => state.orderPreview);
  const selectedCarrierId = useCheckoutStore((state) => state.selectedCarrierId);
  const setVoucherCode = useCheckoutStore((state) => state.setVoucherCode);

  if (cart?.items.length === 0) {
    return (
      <>
        <PageSEO description="Preview voucher eligibility before reviewing the order." noIndex path={routes.checkoutVoucher} title="Checkout Voucher" />
        <Container className="py-10">
          <EmptyState
            action={
              <Link className={buttonStyles({})} to={routes.cart}>
                Return to bag
              </Link>
            }
            className="border-border bg-surface px-6 py-16"
            description="Voucher preview requires a live cart snapshot."
            title="Checkout cannot continue."
          />
        </Container>
      </>
    );
  }

  const setCode = (code: string) => {
    if (code !== voucherCode) {
      setVoucherCode(code);
    } else if (previewQuery.isError) {
      void previewQuery.refetch();
    }
  };
  const appliedVoucher = !previewLoading && !previewError && orderPreview?.voucherCode?.toUpperCase() === voucherCode.toUpperCase() ? orderPreview : null;
  const firstItem = cart?.items[0];
  const needsAddress = carriersQuery.isError || carrierSelectionError || (carrierSelectionRequired && !selectedCarrierId);
  const errorCode = getServiceErrorCode(previewQuery.error);
  const voucherRejected = errorCode?.startsWith('VOUCHER_');
  const vatLabel = formatVatSummary(previewQuery.isSuccess && !previewLoading ? previewQuery.data?.vatSummary : undefined);

  return (
    <>
      <PageSEO description="Preview voucher eligibility before reviewing the order." noIndex path={routes.checkoutVoucher} title="Checkout Voucher" />
      <CheckoutFrame
        step="voucher"
        heading={
          <>
            <p className="checkout-kicker mb-2 hidden md:block">Ưu đãi thanh toán</p>
            <h1>Mã giảm giá &amp; Khuyến mãi</h1>
            <p>Áp dụng mã ưu đãi cho các sản phẩm đủ điều kiện trong đơn hàng.</p>
          </>
        }
        context={firstItem && cart ? (
          <div className="checkout-panel flex items-center gap-3">
            <img alt={firstItem.primaryImage.alt} className="h-16 w-12 rounded-sm object-cover" height={64} src={firstItem.primaryImage.src} width={48} />
            <div className="min-w-0 space-y-1">
              {firstItem.brandName ? <p className="checkout-kicker">{firstItem.brandName}</p> : null}
              <p className="text-sm font-semibold">{cart.totalItems} sản phẩm trong đơn</p>
              <p className="text-xs text-text-secondary">Tạm tính: {formatVnd(cart.subTotal)}</p>
            </div>
          </div>
        ) : null}
        summary={cart && summaryTotals ? (
          <CheckoutSummary count={cart.totalItems} title="Đơn hàng của bạn">
            <div className="hidden md:block"><CheckoutItems items={cart.items} /></div>
            <CheckoutCost overrides={previewValueOverrides} pending={previewLoading} shippingLabel={orderPreview?.shippingServiceName} totals={summaryTotals} vatLabel={vatLabel} voucherCode={voucherCode} />
            <p className="checkout-info"><ShieldCheck size={16} aria-hidden="true" /> Hệ thống tính ưu đãi theo giỏ hàng và kiểm tra lại khi đặt hàng.</p>
          </CheckoutSummary>
        ) : null}
        actions={cart ? (
          <div>
            <Button className="checkout-next" disabled={Boolean(voucherCode && (previewLoading || previewError))} fullWidth onClick={() => navigate(routes.checkoutReview)}>
              Tiếp tục sang bước xem lại đơn hàng <ArrowRight size={16} aria-hidden="true" />
            </Button>
            <div className="checkout-action-row mt-2">
              <button className="checkout-link" onClick={() => { setVoucherCode(''); navigate(routes.checkoutReview); }} type="button">
                Tiếp tục không dùng mã
              </button>
              <Link className="checkout-link" to={routes.checkoutPayment}><ArrowLeft size={15} aria-hidden="true" /> Quay lại bước Thanh toán</Link>
            </div>
          </div>
        ) : null}
      >
        {cartQuery.isLoading ? <LoadingOverlay className="min-h-24" inline label="Đang tải giỏ hàng…" /> : null}
        {cartQuery.isError ? <ErrorCard action={<Button onClick={() => void cartQuery.refetch()}>Thử lại</Button>} description="Hãy tải lại giỏ hàng để tiếp tục." title="Không tải được giỏ hàng" /> : null}
        <section className="checkout-voucher-form space-y-3">
          <VoucherForm defaultValue={voucherCode} loading={previewLoading && Boolean(voucherCode)} onClear={() => setVoucherCode('')} onSubmit={(code) => setCode(code.trim().toUpperCase())} />
          {appliedVoucher?.voucherCode ? (
            <div aria-live="polite" className="checkout-voucher-result">
              <div className="flex flex-wrap items-center gap-2">
                <CircleCheck size={16} aria-hidden="true" />
                <h2 className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">{appliedVoucher.voucherCode}</h2>
                <span className="checkout-chip ml-auto bg-surface uppercase">Đang áp dụng</span>
              </div>
              <p className="mt-2 text-xs text-text-secondary">Giảm {formatVnd(appliedVoucher.discountAmount)} cho đơn hàng này.</p>
              <div className="flex justify-end">
                <button className="checkout-link underline" onClick={() => setVoucherCode('')} type="button">Hủy mã</button>
              </div>
            </div>
          ) : null}
          {needsAddress ? (
            <div className="checkout-info" role="status"><ShieldCheck size={16} aria-hidden="true" /><Link className="underline" to={routes.checkoutAddress}>Kiểm tra địa chỉ và vận chuyển để tính ưu đãi.</Link></div>
          ) : null}
          {previewError ? (
            <div className="checkout-info checkout-info--error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <div className="min-w-0">
                <h2 className="checkout-section-heading text-current">{voucherRejected ? 'Mã không khả dụng' : 'Chưa tính được tổng tiền'}</h2>
                <p className="mt-1">{errorCode === 'VOUCHER_EXPIRED' ? 'Mã ưu đãi đã hết hạn.' : voucherRejected ? 'Mã ưu đãi không áp dụng cho đơn hàng này.' : 'Hãy tính lại tổng tiền hoặc kiểm tra thông tin giao hàng.'}</p>
                {!voucherRejected ? <button className="checkout-link underline" onClick={() => void previewQuery.refetch()} type="button">Tính lại</button> : null}
              </div>
            </div>
          ) : null}
        </section>
      </CheckoutFrame>
    </>
  );
};

export default CheckoutVoucherPage;
