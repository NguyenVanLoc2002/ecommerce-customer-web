import { useEffect } from 'react';
import { ArrowLeft, ArrowRight, MapPin, Pencil, Plus, ShieldCheck } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { routePaths, routes } from '@/constants/routes';
import { useCart } from '@/features/cart/hooks/useCart';
import { CheckoutCarrierSelector } from '@/features/checkout/components/CheckoutCarrierSelector';
import { useCheckoutAddresses, useCheckoutPricing } from '@/features/checkout/hooks/useCheckout';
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
import { formatVatSummary } from '@/shared/utils/formatVatSummary';
import { formatAddress } from '@/shared/utils/formatAddress';

const CheckoutAddressContent = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const cartQuery = useCart();
  const addressesQuery = useCheckoutAddresses();
  const cart = cartQuery.data;
  const {
    carrierOptions,
    carrierSelectionError,
    carriersQuery,
    previewError,
    previewLoading,
    previewQuery,
    previewValueOverrides,
    summaryTotals,
  } = useCheckoutPricing(cart);
  const orderPreview = useCheckoutStore((state) => state.orderPreview);
  const vatLabel = formatVatSummary(previewQuery.isSuccess && !previewLoading ? previewQuery.data?.vatSummary : undefined);
  const selectedAddressId = useCheckoutStore((state) => state.shippingAddressId);
  const selectedCarrierId = useCheckoutStore((state) => state.selectedCarrierId);
  const setCarrierSelectionError = useCheckoutStore((state) => state.setCarrierSelectionError);
  const setOrderPreview = useCheckoutStore((state) => state.setOrderPreview);
  const setSelectedCarrierId = useCheckoutStore((state) => state.setSelectedCarrierId);
  const setShippingAddressId = useCheckoutStore((state) => state.setShippingAddressId);
  const selectedAddressQuery = searchParams.get('selectedAddressId');

  useEffect(() => {
    if (selectedAddressQuery && addressesQuery.data) {
      const next = new URLSearchParams(searchParams);
      next.delete('selectedAddressId');
      setSearchParams(next, { replace: true });
      if (addressesQuery.data.some((address) => address.id === selectedAddressQuery)) {
        setShippingAddressId(selectedAddressQuery);
        return;
      }
    }

    if (!selectedAddressId && addressesQuery.data?.length) {
      const defaultAddress = addressesQuery.data.find((address) => address.isDefault) ?? addressesQuery.data[0];
      setShippingAddressId(defaultAddress.id);
    }
  }, [addressesQuery.data, searchParams, selectedAddressId, selectedAddressQuery, setSearchParams, setShippingAddressId]);

  if (cart?.items.length === 0) {
    return (
      <>
        <PageSEO description="Select a shipping address before reviewing payment and voucher details." noIndex path={routes.checkoutAddress} title="Checkout Address" />
        <Container className="py-10">
          <EmptyState
            action={
              <Link className={buttonStyles({})} to={routes.cart}>
                Return to bag
              </Link>
            }
            className="border-border bg-surface px-6 py-16"
            description="Checkout opens once the cart contains at least one valid item."
            title="Your bag is empty."
          />
        </Container>
      </>
    );
  }

  const addresses = addressesQuery.data;

  return (
    <>
      <PageSEO description="Choose the customer delivery address for this order." noIndex path={routes.checkoutAddress} title="Checkout Address" />
      <CheckoutFrame
        step="address"
        heading={
          <div className="checkout-section-title">
            <h1 className="flex items-center gap-2">
              <MapPin aria-hidden="true" className="size-4 md:hidden" />
              <span className="md:hidden">Địa chỉ nhận hàng</span>
              <span className="hidden md:inline">1. Địa chỉ giao hàng</span>
            </h1>
            {addresses ? <span className="text-xs text-text-secondary md:hidden">{addresses.length} địa chỉ lưu</span> : null}
            <Link className="checkout-link max-md:!hidden" to={routePaths.profileAddressNew('checkout')}>
              <Plus size={14} aria-hidden="true" /> Thêm địa chỉ mới
            </Link>
          </div>
        }
        summary={cart && summaryTotals ? (
          <CheckoutSummary count={cart.totalItems} title={<><span className="md:hidden">Tóm tắt đơn hàng</span><span className="hidden md:inline">Đơn hàng của bạn</span></>}>
            <CheckoutItems items={cart.items} />
            <CheckoutCost
              overrides={previewValueOverrides}
              pending={previewLoading}
              shippingLabel={orderPreview?.shippingServiceName}
              totals={summaryTotals}
              vatLabel={vatLabel}
              voucherCode={orderPreview?.voucherCode}
            />
            <p className="checkout-info max-md:!hidden"><ShieldCheck size={16} aria-hidden="true" /> Phí vận chuyển được tính theo địa chỉ và đơn vị giao hàng đã chọn.</p>
          </CheckoutSummary>
        ) : null}
        actions={cart ? (
          <div className="checkout-action-row">
            <Button className="checkout-next" disabled={!addresses?.some((address) => address.id === selectedAddressId) || cart.staleItemCount > 0} onClick={() => navigate(routes.checkoutPayment)}>
              Tiếp tục sang bước thanh toán <ArrowRight size={16} aria-hidden="true" />
            </Button>
            <Link className="checkout-link" to={routes.cart}><ArrowLeft size={15} aria-hidden="true" /> Quay lại giỏ hàng</Link>
          </div>
        ) : null}
      >
        {addressesQuery.isLoading || cartQuery.isLoading ? <LoadingOverlay className="min-h-24" inline label="Đang tải thông tin giao hàng…" /> : null}
        {addressesQuery.isError ? (
          <ErrorCard action={<Button onClick={() => void addressesQuery.refetch()}>Thử lại</Button>} description="Hãy tải lại sổ địa chỉ để tiếp tục." title="Không tải được địa chỉ" />
        ) : null}
        {cartQuery.isError ? (
          <ErrorCard action={<Button onClick={() => void cartQuery.refetch()}>Thử lại</Button>} description="Hãy tải lại giỏ hàng để tiếp tục." title="Không tải được giỏ hàng" />
        ) : null}
        {addresses?.map((address) => {
          const selected = address.id === selectedAddressId;
          return (
            <article className={`checkout-choice ${selected ? 'is-selected' : ''}`} key={address.id}>
              <div className="flex flex-col items-start justify-between gap-2 md:flex-row">
                <button aria-pressed={selected} className="flex min-h-11 w-full flex-1 items-start gap-3 text-left" onClick={() => setShippingAddressId(address.id)} type="button">
                  <span aria-hidden="true" className="checkout-radio" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className="font-semibold">{address.receiverName}</span>
                      <span className="text-text-secondary">{address.phoneNumber}</span>
                      {address.isDefault ? <span className="checkout-chip uppercase">Mặc định</span> : null}
                    </div>
                    <p className="text-xs leading-relaxed text-text-secondary">{formatAddress(address)}</p>
                  </div>
                </button>
                <Link className="checkout-link ml-7 min-h-11 shrink-0 md:ml-0 md:underline" to={routePaths.profileAddressEdit(address.id, 'checkout')}>
                  <Pencil aria-hidden="true" className="size-3.5 md:hidden" /> Chỉnh sửa
                </Link>
                {!selected ? <button className="checkout-link shrink-0 underline max-md:!hidden" onClick={() => setShippingAddressId(address.id)} type="button">Chọn địa chỉ này</button> : null}
              </div>
            </article>
          );
        })}
        {addresses?.length === 0 ? <p className="checkout-info">Thêm địa chỉ giao hàng để tiếp tục.</p> : null}
        {addresses && <Link className={`checkout-link rounded bg-surface-muted ${addresses.length ? 'md:!hidden' : ''}`} to={routePaths.profileAddressNew('checkout')}><Plus size={15} aria-hidden="true" /> Thêm địa chỉ giao hàng mới</Link>}
        {selectedAddressId ? (
          <CheckoutCarrierSelector
            carrierLoading={carriersQuery.isLoading}
            errorMessage={carriersQuery.isError ? 'Không tải được danh sách đơn vị vận chuyển.' : null}
            onChange={(carrierId) => {
              setCarrierSelectionError(null);
              setSelectedCarrierId(carrierId);
              setOrderPreview(null);
            }}
            onRetry={() => void carriersQuery.refetch()}
            onRetryPreview={() => void previewQuery.refetch()}
            options={carrierOptions}
            previewError={previewError}
            previewLoading={previewLoading}
            selectedCarrierId={selectedCarrierId}
            selectionError={carrierSelectionError}
            deliveryEstimate={previewQuery.isSuccess && !previewLoading ? previewQuery.data?.deliveryEstimate : undefined}
            shippingFee={!previewLoading ? orderPreview?.shippingFee : undefined}
            shippingServiceName={orderPreview?.shippingServiceName}
          />
        ) : null}
      </CheckoutFrame>
    </>
  );
};

export const CheckoutAddressPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const state: unknown = location.state;
  const cartState = state && typeof state === 'object' && 'cartVoucherCode' in state ? state : null;

  useEffect(() => {
    if (!cartState) return;
    const code = typeof cartState.cartVoucherCode === 'string' ? cartState.cartVoucherCode : '';
    useCheckoutStore.setState({ voucherCode: code, voucherPreview: null, orderPreview: null });
    navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null });
  }, [cartState, location.pathname, location.search, navigate]);

  return cartState ? null : <CheckoutAddressContent />;
};

export default CheckoutAddressPage;
