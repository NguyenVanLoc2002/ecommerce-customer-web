import { ArrowRight, Check, Clock3 } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/shared/components/ui/Button';
import { buttonStyles } from '@/shared/components/ui/buttonStyles';
import type { Notification } from '@/shared/types/notification.types';
import { cn } from '@/shared/utils/cn';
import { categories, formatNotificationDate, generalCategory, getCategory, getNotificationAction } from '../notificationPresentation';

type NotificationRowProps = {
  notification: Notification;
  busy: boolean;
  marking: boolean;
  onMarkRead: (id: string) => void;
};

export const NotificationRow = ({ busy, marking, notification, onMarkRead }: NotificationRowProps) => {
  const category = getCategory(notification.type);
  const { Icon, label } = category ? categories[category] : generalCategory;
  const action = getNotificationAction(notification);
  const date = formatNotificationDate(notification.createdAt);
  const { id, read } = notification;

  return (
    <article className={cn('flex min-w-0 items-start gap-3 rounded-card border-s-4 bg-surface p-3.5 sm:gap-4 sm:p-5', read ? 'border-s-transparent' : 'border-s-brand-primary')}>
      <span className={cn('flex size-8 shrink-0 sm:size-10 items-center justify-center rounded-full', read ? 'bg-surface-muted text-text-secondary' : 'bg-brand-subtle text-brand-primary')}>
        <Icon aria-hidden="true" className="size-4 sm:size-5" />
      </span>
      <div className="min-w-0 flex-1 space-y-2 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-text-secondary">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="rounded-chip bg-surface-soft px-2 py-0.5 font-semibold uppercase tracking-wider text-text-primary">{label}</span>
            {date ? (
              <time className="inline-flex items-center gap-1" dateTime={notification.createdAt}>
                <Clock3 aria-hidden="true" className="size-3.5" />{date}
              </time>
            ) : null}
          </div>
          <span className={cn('flex items-center gap-1.5 font-medium', !read && 'text-brand-primary')}>
            {!read ? <span aria-hidden="true" className="size-2 rounded-full bg-brand-primary" /> : null}
            {read ? 'Đã đọc' : 'Chưa đọc'}
          </span>
        </div>
        <div>
          <h3 className={cn('text-sm leading-snug sm:text-base', read ? 'font-medium' : 'font-semibold')}>{notification.title}</h3>
          <p className="mt-1 whitespace-pre-line text-sm leading-normal text-text-secondary">{notification.body}</p>
        </div>
        {action || !read || marking ? (
          <div className="flex flex-wrap gap-x-2 gap-y-1">
            {action ? (
              <Link className={buttonStyles({ className: '!whitespace-normal !px-3 !text-left !text-[11px] !tracking-wide uppercase', size: 'sm', variant: read ? 'muted' : 'dark' })} to={action.to}>
                {action.label}<ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            ) : null}
            {!read || marking ? (
              <Button className="!px-2 !text-xs !tracking-normal" disabled={busy} loading={marking} onClick={() => onMarkRead(id)} size="sm" variant="ghost">
                {!marking ? <Check aria-hidden="true" className="size-4" /> : null}
                {marking ? 'Đang đánh dấu…' : 'Đánh dấu đã đọc'}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
};
