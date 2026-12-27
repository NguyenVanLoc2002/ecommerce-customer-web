import { ArrowRight } from 'lucide-react';

import { Button } from '@/shared/components/ui/Button';

export const AuthSubmit = ({ label, pending, busy, disabled, showArrow = true }: {
  label: string;
  pending: string;
  busy: boolean;
  disabled?: boolean;
  showArrow?: boolean;
}) => (
  <Button
    className="uppercase [--color-text-primary:var(--auth-action)]"
    disabled={disabled}
    fullWidth
    loading={busy}
    type="submit"
    variant="dark"
  >
    {busy ? pending : label}
    {!busy && showArrow && <ArrowRight aria-hidden="true" className="size-4" />}
  </Button>
);
