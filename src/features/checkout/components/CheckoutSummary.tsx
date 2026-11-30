import { useId, type ReactNode } from 'react';

export const CheckoutSummary = ({ title, count, children }: { title: ReactNode; count?: number; children: ReactNode }) => {
  const titleId = useId();

  return (
    <aside aria-labelledby={titleId} className="checkout-panel checkout-summary">
      <div className="checkout-section-title">
        <h2 id={titleId}>{title}</h2>
        {count !== undefined ? <span className="text-xs text-text-secondary">{count} sản phẩm</span> : null}
      </div>
      {children}
    </aside>
  );
};
