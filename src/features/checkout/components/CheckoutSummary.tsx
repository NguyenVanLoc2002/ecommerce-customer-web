import type { ReactNode } from 'react';

export const CheckoutSummary = ({ title, count, children }: { title: string; count?: number; children: ReactNode }) => (
  <aside className="checkout-panel checkout-summary">
    <div className="checkout-section-title">
      <h2>{title}</h2>
      {count !== undefined ? <span className="text-xs text-text-secondary">{count} sản phẩm</span> : null}
    </div>
    {children}
  </aside>
);
