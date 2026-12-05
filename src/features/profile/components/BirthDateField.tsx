import { useId, type Ref } from 'react';

import { latestBirthDate } from '@/features/profile/lib/birthDate';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { cn } from '@/shared/utils/cn';

type BirthDateFieldProps = {
  value: string;
  error?: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  fieldRef: Ref<HTMLFieldSetElement>;
};

const days = Array.from({ length: 31 }, (_, index) => index + 1);
const months = Array.from({ length: 12 }, (_, index) => index + 1);

export const BirthDateField = ({ error, fieldRef, onBlur, onChange, value }: BirthDateFieldProps) => {
  const errorId = useId();
  const maxDate = latestBirthDate();
  const [year = '', month = '', day = ''] = value.split('-');
  const currentYear = Number(maxDate.slice(0, 4));
  const years = Array.from({ length: currentYear - 1900 + 1 }, (_, index) => String(currentYear - index));
  if (year && !years.includes(year)) years.push(year);

  const setPart = (part: 'year' | 'month' | 'day', nextValue: string) => {
    const parts = { year, month, day, [part]: nextValue };
    onChange(parts.year || parts.month || parts.day ? [parts.year, parts.month, parts.day].join('-') : '');
  };

  return (
    <fieldset className="min-w-0 max-w-md sm:col-span-2" ref={fieldRef} tabIndex={-1}>
      <legend className="mb-2 hidden text-xs font-semibold uppercase tracking-wide lg:block">Ngày sinh</legend>
      <div className="lg:hidden">
        <Input
          autoComplete="bday"
          error={error}
          label="Ngày sinh"
          max={maxDate}
          onBlur={onBlur}
          onChange={(event) => onChange(event.currentTarget.value)}
          type="date"
          value={year && month && day ? value : ''}
          variant="account"
        />
      </div>
      <div className="hidden grid-cols-[1fr_1fr_1.25fr] gap-3 lg:grid">
        {([
          { part: 'day', label: 'Ngày', autoComplete: 'bday-day', value: day, options: days },
          { part: 'month', label: 'Tháng', autoComplete: 'bday-month', value: month, options: months },
          { part: 'year', label: 'Năm', autoComplete: 'bday-year', value: year, options: years },
        ] as const).map((part) => (
          <Select
            aria-describedby={error ? errorId : undefined}
            aria-invalid={error ? true : undefined}
            autoComplete={part.autoComplete}
            className={cn(error && 'border-danger')}
            key={part.part}
            label={part.label}
            onBlur={onBlur}
            onChange={(event) => setPart(part.part, event.currentTarget.value)}
            value={part.value}
            variant="account"
          >
            <option value="">{part.label}</option>
            {part.options.map((option) => (
              <option key={option} value={String(option).padStart(2, '0')}>{option}</option>
            ))}
          </Select>
        ))}
      </div>
      {error ? <p className="mt-2 hidden text-sm text-danger lg:block" id={errorId} role="alert">{error}</p> : null}
    </fieldset>
  );
};
