import type { CartTotals } from '@/shared/types/commerce.types';
import { formatVnd } from '@/shared/utils/formatVnd';

type CheckoutCostProps = {
  totals: CartTotals;
  overrides?: Partial<Record<'shippingFee' | 'discountTotal' | 'grandTotal', string>>;
  pending?: boolean;
  shippingLabel?: string | null;
  voucherCode?: string | null;
  vatLabel?: string | null;
  final?: boolean;
  totalOnly?: boolean;
};

export const CheckoutCost = ({
  totals, overrides, pending = false, shippingLabel, voucherCode, vatLabel, final = false, totalOnly = false,
}: CheckoutCostProps) => (
  <dl aria-busy={pending} aria-live="polite" className="checkout-cost">
    {!totalOnly ? (
      <>
        <div>
          <dt>Tiền hàng{vatLabel ? <small>{vatLabel}</small> : null}</dt>
          <dd>{formatVnd(totals.subTotal)}</dd>
        </div>
        <div>
          <dt>Phí vận chuyển{shippingLabel ? <small>{shippingLabel}</small> : null}</dt>
          <dd>{overrides?.shippingFee ?? formatVnd(totals.shippingFee)}</dd>
        </div>
        {voucherCode || totals.discountTotal > 0 ? (
          <div>
            <dt>Mã ưu đãi{voucherCode ? <span className="checkout-chip">{voucherCode}</span> : null}</dt>
            <dd>{overrides?.discountTotal ?? (totals.discountTotal ? `−${formatVnd(totals.discountTotal)}` : formatVnd(0))}</dd>
          </div>
        ) : null}
      </>
    ) : null}
    <div className="checkout-cost-total">
      <dt>{final ? 'Tổng thanh toán' : 'Tổng thanh toán tạm tính'}</dt>
      <dd>{overrides?.grandTotal ?? formatVnd(totals.grandTotal)}</dd>
    </div>
  </dl>
);
