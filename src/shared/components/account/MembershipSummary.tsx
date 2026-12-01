import type { MembershipProgress } from '@/shared/types/auth.types';

const tierLabels = { BRONZE: 'Đồng', SILVER: 'Bạc', GOLD: 'Vàng', DIAMOND: 'Kim cương' } as const;
const formatPoints = (points: number) => points.toLocaleString('vi-VN');

export const MembershipSummary = ({ membership }: { membership: MembershipProgress }) => (
  <div className="space-y-1.5 text-xs text-text-secondary">
    <p className="font-semibold text-brand-primary">Hạng {tierLabels[membership.tier]}</p>
    <p>{formatPoints(membership.availablePoints)} điểm khả dụng</p>
    <p>{formatPoints(membership.qualifyingPoints)} điểm xét hạng</p>
    {membership.nextTier ? (
      <>
        <progress
          aria-label={`Tiến độ lên hạng ${tierLabels[membership.nextTier]}`}
          className="block h-1.5 w-full accent-brand-primary"
          max={100}
          value={membership.progressPercent}
        />
        <p>Còn {formatPoints(membership.pointsToNextTier)} điểm để lên hạng {tierLabels[membership.nextTier]}</p>
      </>
    ) : (
      <p>Bạn đã đạt hạng cao nhất.</p>
    )}
  </div>
);
