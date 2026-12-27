import { shipmentProgressSteps, shipmentStatusLabels } from '@/shared/lib/shipmentTracking';
import { cn } from '@/shared/utils/cn';
import type { ShipmentStatus } from '@/shared/types/shipment.types';

type ShipmentProgressBarProps = {
  status: ShipmentStatus;
};

export const ShipmentProgressBar = ({ status }: ShipmentProgressBarProps) => {
  const activeIndex = shipmentProgressSteps.indexOf(status);

  return (
    <ol className="grid gap-4 md:grid-cols-5">
      {shipmentProgressSteps.map((step, index) => {
        const complete = index <= activeIndex;

        return (
          <li aria-current={step === status ? 'step' : undefined} className="space-y-3" key={step}>
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  'inline-flex h-9 w-9 items-center justify-center border text-[11px] font-bold uppercase tracking-[0.16em]',
                  complete ? 'border-text-primary bg-text-primary text-surface' : 'border-border text-outline',
                )}
              >
                {index + 1}
              </span>
              <span className={cn('text-[11px] font-bold uppercase tracking-[0.18em]', complete ? 'text-text-primary' : 'text-outline')}>
                {shipmentStatusLabels[step]}
              </span>
            </div>
            <div className={cn('h-px w-full', complete ? 'bg-text-primary' : 'bg-border')} />
          </li>
        );
      })}
    </ol>
  );
};
