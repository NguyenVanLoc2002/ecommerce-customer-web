import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

export const AuthHeading = ({ title, description, eyebrow, eyebrowMarker = false, centered = false }: {
  title: string;
  description: ReactNode;
  eyebrow?: string;
  eyebrowMarker?: boolean;
  centered?: boolean;
}) => (
  <header className={cn('mb-8', centered && 'text-center')}>
    {eyebrow && (
      <p className={cn('mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-text-secondary', centered && 'justify-center')}>
        {eyebrowMarker && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />}
        {eyebrow}
      </p>
    )}
    <h1 className="text-2xl font-semibold leading-tight tracking-tight text-text-primary">{title}</h1>
    <p className="mt-3 break-words text-sm leading-relaxed text-text-secondary">{description}</p>
  </header>
);
