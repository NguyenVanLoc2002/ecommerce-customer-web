import { useEffect, useSyncExternalStore } from 'react';
import { ArrowLeft, ArrowRight, Banknote, LockKeyhole, MapPin, ShieldCheck, WalletCards } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

import { config } from '@/constants/config';
import { routes } from '@/constants/routes';
import { useCart } from '@/features/cart/hooks/useCart';
import { useCheckoutAddresses, useCheckoutPricing } from '@/features/checkout/hooks/useCheckout';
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
import { Textarea } from '@/shared/components/ui/Textarea';
import { formatAddress } from '@/shared/utils/formatAddress';
import { formatVatSummary } from '@/shared/utils/formatVatSummary';
import { PAYMENT_METHODS } from '@/shared/types/enums';
import { PAYMENT_PROVIDERS } from '@/shared/types/payment.types';

const checkoutMobileQuery = '(max-width: 767px)';
const isCheckoutMobile = () => window.matchMedia(checkoutMobileQuery).matches;
const subscribeToCheckoutViewport = (onChange: () => void) => {
  const query = window.matchMedia(checkoutMobileQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

const paymentOptions = [
  {
    value: PAYMENT_METHODS.COD,
    title: 'Thanh toán khi nhận hàng (COD)',
    description: 'Thanh toán khi nhận được đơn hàng.',
  },
  {
    value: PAYMENT_METHODS.ONLINE,
    title: 'Thanh toán trực tuyến (ONLINE)',
    description: 'Chọn MoMo hoặc PayPal để thanh toán sau khi tạo đơn.',
  },
] as const;

const providerOptions = [
  {
    value: PAYMENT_PROVIDERS.MOMO,
    title: 'Ví điện tử MoMo / QR Code',
    description: 'Ví điện tử nội địa. Bạn sẽ được chuyển sang MoMo để xác nhận thanh toán.',
  },
  {
    value: PAYMENT_PROVIDERS.PAYPAL,
    title: 'PayPal Quốc tế',
    description: 'Thanh toán quốc tế qua PayPal. Bạn sẽ được chuyển sang PayPal để xác nhận thanh toán.',
  },
] as const;

const mockProviderOption = {
  value: PAYMENT_PROVIDERS.MOCK,
  title: 'Mock payment',
  description: 'Development-only gateway used by the automated end-to-end purchase journey.',
} as const;

export const CheckoutPaymentPage = () => {
  const navigate = useNavigate();
  const cartQuery = useCart();
  const mobile = useSyncExternalStore(subscribeToCheckoutViewport, isCheckoutMobile);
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
  const customerNote = useCheckoutStore((state) => state.customerNote);
  const orderPreview = useCheckoutStore((state) => state.orderPreview);
  const paymentMethod = useCheckoutStore((state) => state.paymentMethod);
  const paymentProvider = useCheckoutStore((state) => state.paymentProvider);
  const selectedCarrierId = useCheckoutStore((state) => state.selectedCarrierId);
  const setCustomerNote = useCheckoutStore((state) => state.setCustomerNote);
  const setPaymentMethod = useCheckoutStore((state) => state.setPaymentMethod);
  const setPaymentProvider = useCheckoutStore((state) => state.setPaymentProvider);
  const shippingAddressId = useCheckoutStore((state) => state.shippingAddressId);
  const addressesQuery = useCheckoutAddresses();
  const address = addressesQuery.data?.find((item) => item.id === shippingAddressId);
  const vatLabel = formatVatSummary(previewQuery.isSuccess && !previewLoading ? previewQuery.data?.vatSummary : undefined);
  const visibleProviderOptions = config.e2eMode ? [...providerOptions, mockProviderOption] : providerOptions;

  useEffect(() => {
    if (!shippingAddressId) {
      navigate(routes.checkoutAddress, { replace: true });
    }
  }, [navigate, shippingAddressId]);

  if (cart?.items.length === 0) {
    return (
      <>
        <PageSEO description="Select the payment method and add delivery notes for this order." noIndex path={routes.checkoutPayment} title="Checkout Payment" />
        <Container className="py-10">
          <EmptyState
            action={
              <Link className={buttonStyles({})} to={routes.cart}>
                Return to bag
              </Link>
            }
            className="border-border bg-surface px-6 py-16"
            description="Checkout payment depends on a valid cart and selected shipping address."
            title="Checkout cannot continue."
          />
        </Container>
      </>
    );
  }

  const quoteIssue = carriersQuery.isError || carrierSelectionError || (carrierSelectionRequired && !selectedCarrierId);
  const paymentNotice = (
    <div className="checkout-info checkout-payment-notice">
      <ShieldCheck aria-hidden="true" size={16} />
      <div>
        <p className="font-semibold text-text-primary">Xác nhận thanh toán</p>
        <p>Chưa thu tiền ở bước này. Nếu chọn thanh toán trực tuyến, bạn sẽ xác nhận giao dịch trên cổng thanh toán sau khi tạo đơn.</p>
      </div>
    </div>
  );

  return (
    <>
      <PageSEO description="Select the payment method and add delivery notes for this order." noIndex path={routes.checkoutPayment} title="Checkout Payment" />
      <CheckoutFrame
        step="payment"
        heading={
          <>
            <p className="checkout-kicker mb-2 hidden md:block">Phương thức thanh toán</p>
            <h1><span className="md:hidden">Phương thức thanh toán</span><span className="hidden md:inline">Chọn cách bạn thanh toán</span></h1>
            <p>Chọn phương thức thanh toán và thêm ghi chú giao hàng nếu cần.</p>
          </>
        }
        context={address ? (
          <section className="checkout-panel">
            <div className="checkout-section-title items-center">
              <h2 className="checkout-section-heading"><MapPin size={15} aria-hidden="true" /> Giao đến</h2>
              <Link aria-label="Đổi địa chỉ giao hàng" className="checkout-link shrink-0 underline" to={routes.checkoutAddress}>Đổi</Link>
            </div>
            <p className="mt-2 text-xs font-semibold">{address.receiverName} · {address.phoneNumber}</p>
            <p className="mt-1 text-xs text-text-secondary">{formatAddress(address)}</p>
          </section>
        ) : null}
        summary={cart && summaryTotals ? (
          <CheckoutSummary count={cart.totalItems} title={<><span className="md:hidden">Tóm tắt thanh toán</span><span className="hidden md:inline">Đơn hàng của bạn</span></>}>
            <div className="checkout-payment-items"><CheckoutItems items={cart.items} /></div>
            <div className="mt-3">
              <CheckoutCost overrides={previewValueOverrides} pending={previewLoading} shippingLabel={orderPreview?.shippingServiceName} totals={summaryTotals} vatLabel={vatLabel} voucherCode={orderPreview?.voucherCode} />
            </div>
            {address ? (
              <div className="checkout-info max-md:!hidden">
                <MapPin size={16} aria-hidden="true" />
                <div>
                  <p className="checkout-kicker">Địa chỉ nhận hàng</p>
                  <p className="font-semibold text-text-primary">{address.receiverName} · {address.phoneNumber}</p>
                  <p>{formatAddress(address)}</p>
                </div>
                <Link aria-label="Đổi địa chỉ giao hàng" className="checkout-link ml-auto shrink-0 underline" to={routes.checkoutAddress}>Thay đổi</Link>
              </div>
            ) : null}
            {quoteIssue ? <Link className="checkout-link underline" to={routes.checkoutAddress}>Kiểm tra địa chỉ và vận chuyển</Link> : null}
            {!quoteIssue && previewError ? <Button className="mt-3" onClick={() => void previewQuery.refetch()} size="sm" variant="secondary">Tính lại tổng tiền</Button> : null}
            {mobile ? paymentNotice : null}
          </CheckoutSummary>
        ) : null}
        actions={cart ? (
          <>
            {mobile ? null : paymentNotice}
            <div className="checkout-action-row">
              <Button className="checkout-next" onClick={() => navigate(routes.checkoutVoucher)}>
                Tiếp tục sang bước khuyến mãi <ArrowRight size={16} aria-hidden="true" />
              </Button>
              <Link className="checkout-link" to={routes.checkoutAddress}><ArrowLeft size={15} aria-hidden="true" /> Quay lại bước Địa chỉ</Link>
            </div>
          </>
        ) : null}
      >
        {cartQuery.isLoading ? <LoadingOverlay className="min-h-24" inline label="Đang tải giỏ hàng…" /> : null}
        {cartQuery.isError ? <ErrorCard action={<Button onClick={() => void cartQuery.refetch()}>Thử lại</Button>} description="Hãy tải lại giỏ hàng để tiếp tục." title="Không tải được giỏ hàng" /> : null}
        <div aria-label="Phương thức thanh toán" className="checkout-payment-options grid gap-3" role="group">
          {(mobile ? [paymentOptions[1], paymentOptions[0]] : paymentOptions).map((option) => {
            const selected = paymentMethod === option.value;
            const online = option.value === PAYMENT_METHODS.ONLINE;
            return (
              <section className={`checkout-choice ${selected ? 'is-selected' : ''}`} key={option.value}>
                <button aria-pressed={selected} className="flex min-h-11 w-full items-start gap-3 text-left" onClick={() => setPaymentMethod(option.value)} type="button">
                  <span aria-hidden="true" className="checkout-radio" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{option.title}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-text-secondary">{option.description}</span>
                  </span>
                  {online ? <LockKeyhole aria-hidden="true" size={15} /> : <Banknote aria-hidden="true" size={17} />}
                </button>
                {online && selected ? (
                  <div aria-label="Cổng thanh toán" className="mt-4 grid gap-2" role="group">
                    <p className="checkout-kicker mb-1 hidden md:block">Cổng đối tác khả dụng</p>
                    {visibleProviderOptions.map((provider) => {
                      const active = paymentProvider === provider.value;
                      return (
                        <button
                          aria-pressed={active}
                          className={`checkout-provider flex min-h-11 w-full items-start gap-3 rounded p-3 text-left ${active ? 'is-selected' : ''}`}
                          key={provider.value}
                          onClick={() => setPaymentProvider(provider.value)}
                          type="button"
                        >
                          <span aria-hidden="true" className="checkout-radio" />
                          <WalletCards aria-hidden="true" className={provider.value === PAYMENT_PROVIDERS.MOMO ? 'checkout-provider-icon checkout-provider-icon--momo' : 'checkout-provider-icon'} size={21} />
                          <span className="min-w-0">
                            <span className="block text-xs font-semibold">{provider.title}</span>
                            <span className="mt-1 block text-xs leading-relaxed text-text-secondary">{provider.description}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
        <div className="checkout-panel checkout-payment-note">
          <Textarea
            label="Ghi chú đơn hàng (tùy chọn)"
            maxLength={500}
            onChange={(event) => setCustomerNote(event.target.value)}
            placeholder="Ví dụ: Giao giờ hành chính, gọi trước khi đến…"
            value={customerNote}
            variant="transaction"
          />
        </div>
      </CheckoutFrame>
    </>
  );
};

export default CheckoutPaymentPage;
