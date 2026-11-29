import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/shared/components/ui/Button';

type DataPaginationProps = {
  page: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onChange: (page: number) => void;
};

export const DataPagination = ({ page, totalPages, hasPrevious, hasNext, onChange }: DataPaginationProps) => {
  if (totalPages <= 1 && !hasPrevious) return null;

  return (
    <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
      <span aria-live="polite" className="text-sm text-text-secondary">Trang {page + 1} / {Math.max(totalPages, page + 1)}</span>
      <div className="flex gap-2">
        <Button aria-label="Trang trước" disabled={!hasPrevious} onClick={() => onChange(page - 1)} size="sm" variant="ghost">
          <ChevronLeft aria-hidden="true" className="size-4" />
        </Button>
        <Button aria-label="Trang tiếp" disabled={!hasNext} onClick={() => onChange(page + 1)} size="sm" variant="ghost">
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </nav>
  );
};
