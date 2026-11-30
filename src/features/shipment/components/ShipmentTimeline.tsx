import { MapPin } from 'lucide-react';

import { formatShipmentTimestamp, getShipmentAttention, getShipmentEventsNewestFirst, shipmentAttentionLabels, shipmentStatusLabels } from '@/shared/lib/shipmentTracking';
import type { Shipment } from '@/shared/types/shipment.types';

type ShipmentTimelineProps = {
  shipment: Shipment;
};

export const ShipmentTimeline = ({ shipment }: ShipmentTimelineProps) => {
  const events = getShipmentEventsNewestFirst(shipment.events);
  const attention = getShipmentAttention(shipment);
  if (!events.length) {
    return <p className="px-5 py-6 text-sm text-text-secondary md:px-8">Đơn vị vận chuyển chưa cập nhật sự kiện.</p>;
  }

  return (
    <ol className="px-5 py-6 md:px-8">
      {events.map((event, index) => (
        <li className="relative grid grid-cols-[16px_minmax(0,1fr)] gap-4 pb-7 last:pb-0" key={event.id}>
          {index < events.length - 1 ? <span aria-hidden="true" className="absolute bottom-0 left-[7px] top-3 w-px bg-border" /> : null}
          <span aria-hidden="true" className={index === 0
            ? 'z-10 mt-1 size-4 rounded-full border-4 border-text-primary bg-surface'
            : 'z-10 ml-1 mt-2 size-2 rounded-full bg-text-primary'}
          />
          <div className="min-w-0 break-words">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
              <span className="font-semibold text-text-primary">{index === 0 && attention && event.status === shipment.status
                ? shipmentAttentionLabels[attention]
                : shipmentStatusLabels[event.status] ?? 'Cập nhật vận đơn'}</span>
              <time className="font-mono" dateTime={event.eventTime}>{formatShipmentTimestamp(event.eventTime)}</time>
            </div>
            {event.description || event.location ? <p className="mt-2 break-words text-sm leading-6 text-text-secondary">{event.description || event.location}</p> : null}
            {event.location && event.description ? (
              <p className="mt-2 flex items-center gap-2 text-xs text-text-secondary"><MapPin aria-hidden="true" className="size-3 shrink-0" />{event.location}</p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
};
