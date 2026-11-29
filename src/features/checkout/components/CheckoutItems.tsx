import type { CartItem } from '@/shared/types/commerce.types';
import { formatVnd } from '@/shared/utils/formatVnd';

type CheckoutItem = Pick<CartItem, 'id' | 'primaryImage' | 'productName' | 'brandName' | 'color' | 'size' | 'variantName' | 'quantity' | 'subtotal'>;

export const CheckoutItems = ({ items }: { items: readonly CheckoutItem[] }) => (
  <ul className="checkout-items" role="list">
    {items.map((item) => (
      <li className="checkout-item" key={item.id}>
        <img alt={item.primaryImage.alt} height={item.primaryImage.height} loading="lazy" src={item.primaryImage.src} width={item.primaryImage.width} />
        <div className="checkout-item-description">
          {item.brandName ? <p className="checkout-kicker">{item.brandName}</p> : null}
          <p className="font-semibold">{item.productName}</p>
          <p className="text-xs text-text-secondary">{[item.variantName || [item.color, item.size].filter(Boolean).join(' / '), `SL: ${item.quantity}`].filter(Boolean).join(' · ')}</p>
        </div>
        <p className="checkout-item-price">{formatVnd(item.subtotal)}</p>
      </li>
    ))}
  </ul>
);
