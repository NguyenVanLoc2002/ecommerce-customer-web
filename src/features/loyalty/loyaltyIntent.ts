import { createIdempotencyKey } from '@/shared/utils/createIdempotencyKey';
import { getServiceErrorCode, getServiceErrorStatus } from '@/shared/lib/idempotentMutation';
import type { Command } from './loyaltyService';

export type Intent = { key: string; command: Command };
const storageKey = (actor: string) => `locen-loyalty-intent-v1:${actor}`;
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export const loadIntent = (actor: string, store: Store): Intent | null => {
  const raw = store.getItem(storageKey(actor));
  if (!raw) return null;
  const intent = JSON.parse(raw) as Intent;
  if (!intent?.key || !intent.command || !['redeem','cancel','claim'].includes(intent.command.kind)) {
    throw new Error('Không thể đọc yêu cầu đang chờ. Vui lòng liên hệ hỗ trợ.');
  }
  return intent;
};
export const beginIntent = (actor: string, command: Command, store: Store): Intent => {
  const current = loadIntent(actor, store);
  if (current) return current;
  const intent = { key: createIdempotencyKey('loyalty'), command };
  store.setItem(storageKey(actor), JSON.stringify(intent));
  return intent;
};
export const clearIntent = (actor: string, store: Store) => store.removeItem(storageKey(actor));

export const keepIntentAfter = (error: unknown) => {
  const code = getServiceErrorCode(error);
  const status = getServiceErrorStatus(error);
  // Network/5xx, in-progress or an unresolved conflicting intent require reconciliation;
  // never silently mint another key when the original could already have committed.
  return !status || status >= 500 || status === 401 || status === 403 ||
    code === 'REQUEST_FAILED' || code === 'IDEMPOTENCY_REQUEST_IN_PROGRESS' ||
    code === 'IDEMPOTENCY_KEY_CONFLICT' || code === 'IDEMPOTENCY_REPLAY_NOT_AVAILABLE';
};

const messages: Record<string, string> = {
  LOYALTY_INACTIVE: 'Chương trình hoặc quà đã hết hiệu lực.',
  LOYALTY_OUTSIDE_PILOT: 'Địa chỉ không nằm trong vùng giao quà thí điểm.',
  LOYALTY_STOCK_EXHAUSTED: 'Quà đã hết suất.',
  LOYALTY_LIMIT_REACHED: 'Đã đạt hạn mức đổi quà.',
  LOYALTY_INSUFFICIENT_POINTS: 'Không đủ điểm khả dụng.',
  LOYALTY_RECOVERY_PENDING: 'Đang có điểm chờ thu hồi; chưa thể đổi quà.',
  LOYALTY_INVALID_TRANSITION: 'Trạng thái lượt đổi đã thay đổi. Hãy kiểm tra lại.',
  LOYALTY_CLAIM_WINDOW_EXPIRED: 'Đã hết thời hạn yêu cầu xử lý 14 ngày.',
  CONFLICT: 'Dữ liệu đã thay đổi. Hãy kiểm tra và xác nhận lại.',
  OPTIMISTIC_LOCK_CONFLICT: 'Phiên bản quà đã thay đổi. Hãy xác nhận lại.',
  IDEMPOTENCY_REQUEST_IN_PROGRESS: 'Yêu cầu đang xử lý. Hãy thử lại cùng yêu cầu.',
  IDEMPOTENCY_KEY_CONFLICT: 'Yêu cầu đã có dữ liệu khác. Không tạo lượt mới; hãy liên hệ hỗ trợ.',
  IDEMPOTENCY_REPLAY_NOT_AVAILABLE: 'Chưa thể khôi phục kết quả; hãy kiểm tra lịch sử hoặc liên hệ hỗ trợ.',
  FORBIDDEN: 'Không có quyền thực hiện thao tác này.',
  NOT_FOUND: 'Không tìm thấy dữ liệu hoặc lượt đổi không thuộc tài khoản của bạn.',
};
export const loyaltyError = (error: unknown) => messages[getServiceErrorCode(error) ?? ''] ??
  (keepIntentAfter(error) ? 'Chưa xác định kết quả yêu cầu. Hãy thử lại với cùng mã hoặc kiểm tra lịch sử.' : 'Yêu cầu không thành công. Hãy kiểm tra thông tin và thử lại.');
