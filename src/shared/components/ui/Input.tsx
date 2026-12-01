import { forwardRef, useId } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  labelDetail?: ReactNode;
  error?: string;
  hint?: string;
  variant?: 'default' | 'auth' | 'transaction' | 'account';
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, error, hint, id, label, labelDetail, variant = 'default', ...props },
  ref,
) {
  const authVariant = variant === 'auth';
  const transactionVariant = variant === 'transaction';
  const accountVariant = variant === 'account';
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const labelId = fieldId + '-label';
  const messageId = `${fieldId}-message`;
  const describedBy = [props['aria-describedby'], error || hint ? messageId : undefined].filter(Boolean).join(' ') || undefined;

  return (
    <label className="flex w-full flex-col gap-2 text-sm text-text-primary" htmlFor={fieldId}>
      <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className={cn(
          authVariant || transactionVariant ? 'text-xs font-medium text-text-secondary' : 'text-sm font-medium',
          accountVariant && 'lg:text-xs lg:font-semibold lg:uppercase lg:tracking-wide',
        )}>
          <span id={labelId}>{label}</span>
          {accountVariant && props['aria-required'] === 'true' ? <span aria-hidden="true" className="text-danger"> *</span> : null}
        </span>
        {labelDetail}
      </span>
      <input
        {...props}
        aria-describedby={describedBy}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-labelledby={props['aria-labelledby'] ?? (props['aria-label'] ? undefined : labelId)}
        className={cn(
          'min-h-11 rounded-input border bg-surface px-3 text-base text-text-primary transition-colors duration-200 placeholder:text-text-secondary/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-secondary disabled:opacity-70',
          error ? 'border-danger' : 'border-border hover:border-outline',
          accountVariant && 'min-w-0 lg:bg-surface-muted lg:text-sm',
          className,
        )}
        id={fieldId}
        ref={ref}
      />
      {error ? <span className="text-sm text-danger" id={messageId} role="alert">{error}</span> : null}
      {!error && hint ? <span className="text-sm text-text-secondary" id={messageId}>{hint}</span> : null}
    </label>
  );
});
