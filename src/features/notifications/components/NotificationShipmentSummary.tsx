import { useSyncExternalStore } from 'react';
import { MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';

import { routePaths } from '@/constants/routes';
import { buttonStyles } from '@/shared/components/ui/buttonStyles';
import { useShipmentByOrderId } from '@/shared/hooks/useShipment';
import { getShipmentAttention, shipmentAttentionLabels, shipmentProgressSteps, shipmentStatusLabels } from '@/shared/lib/shipmentTracking';
import { cn } from '@/shared/utils/cn';
import { formatNotificationDate } from '../notificationPresentation';

const desktopViewport = '(min-width: 1024px)';
const isDesktop = () => window.matchMedia(desktopViewport).matches;
const subscribe = (listener: () => void) => {
  const query = window.matchMedia(desktopViewport);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};

export const NotificationShipmentSummary = ({ orderId }: { orderId: string }) => {
  const desktop = useSyncExternalStore(subscribe, isDesktop);
  const shipmentQuery = useShipmentByOrderId(orderId, desktop);
  const shipment = shipmentQuery.data;

  // The notification remains usable when its optional shipment summary is unavailable.
  if (!desktop || !shipment || shipment.orderId !== orderId) return null;

  const attention = getShipmentAttention(shipment);
  const status = attention ? shipmentAttentionLabels[attention] : shipmentStatusLabels[shipment.status];
  const currentStep = shipmentProgressSteps.indexOf(shipment.status);
  const estimatedDelivery = shipment.estimatedDeliveryDate ? formatNotificationDate(shipment.estimatedDeliveryDate) : undefined;

  return (
    <aside aria-labelledby="notification-shipment" className="rounded-card bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider" id="notification-shipment">Theo dõi vận chuyển</h2>
        {shipment.carrier ? (
          <p className="rounded-chip bg-brand-subtle px-2 py-1 text-[11px] font-semibold text-brand-primary">{shipment.carrier}</p>
        ) : null}
      </div>
      <p className="mt-4 font-semibold">Đơn hàng #{shipment.orderCode}</p>
      {estimatedDelivery && !attention && !shipment.deliveredAt ? (
        <p className="mt-1 text-xs text-text-secondary">Dự kiến giao hàng · {estimatedDelivery}</p>
      ) : null}
      {!attention && currentStep >= 0 ? (
        <div aria-hidden="true" className="mt-4 flex gap-1">
          {shipmentProgressSteps.map((step, index) => (
            <span className={cn('h-1.5 flex-1 rounded-chip', index <= currentStep ? 'bg-brand-primary' : 'bg-surface-soft')} key={step} />
          ))}
        </div>
      ) : null}
      {status ? <p className="mt-2 text-xs text-text-secondary">{status}</p> : null}
      {shipment.trackingNumber ? (
        <p className="mt-4 break-words border-t border-border pt-4 text-sm">Mã vận đơn · {shipment.trackingNumber}</p>
      ) : null}
      <Link
        className={buttonStyles({ className: 'mt-5 !whitespace-normal uppercase', fullWidth: true, variant: 'muted' })}
        to={routePaths.orderTracking(orderId)}
      >
        <MapPin aria-hidden="true" className="size-4 shrink-0" />Tra cứu hành trình chi tiết
      </Link>
    </aside>
  );
};
