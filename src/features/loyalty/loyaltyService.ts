import { apiClient } from '@/shared/lib/axios';
import type { ApiResponse, PagedResponse } from '@/shared/types/api.types';

export type Program = { id: string; name: string; description: string | null; startsAt: string; endsAt: string; provinceCodes: string[]; published: boolean; version: number };
export type Reward = { id: string; programId: string; name: string; description: string | null; imageUrl: string | null; points: number; availableStock: number; customerLimit: number; published: boolean; version: number; program: Program };
export type Catalog = { availablePoints: number; recoveryPoints: number; rewards: PagedResponse<Reward> };
export type Status = 'ACCEPTED' | 'HANDOVER_PENDING' | 'FULFILLED' | 'CLAIM_REQUESTED' | 'REPLACEMENT_PENDING' | 'CANCELLED' | 'REFUNDED';
export type ClaimType = 'DEFECTIVE' | 'DAMAGED' | 'WRONG_ITEM' | 'FULFILLMENT_ERROR';
export type Redemption = { redemptionId: string; customerId: string; rewardId: string; programId: string; rewardName: string; rewardVersion: number; points: number; availablePoints: number; status: Status; acceptedAt: string; targetAt: string; receivedAt: string | null; reviewRequired: boolean; events: { action: string; occurredAt: string; availableBefore: number; availableAfter: number }[] };
export type LedgerEntry = { id: number; type: string; redemptionId: string | null; orderId: string | null; originalDebitId: number | null; documentType: string | null; documentRef: string | null; availableDelta: number; qualifyingDelta: number; recoveryDelta: number; availableBefore: number | null; availableAfter: number | null; tierBefore: string | null; tierAfter: string | null; occurredAt: string };
export type Command = { kind: 'redeem'; payload: { rewardId: string; rewardVersion: number; addressId: string } } | { kind: 'cancel'; id: string; payload: { reason: string } } | { kind: 'claim'; id: string; payload: { reason: string; claimType: ClaimType; documentRef: string } };

export const loyaltyService = {
  catalog: (page: number, programId?: string) => apiClient.get<ApiResponse<Catalog>, Catalog>('/loyalty/rewards', { params: { page, size: 20, programId } }),
  list: (page: number) => apiClient.get<ApiResponse<PagedResponse<Redemption>>, PagedResponse<Redemption>>('/loyalty/redemptions', { params: { page, size: 20 } }),
  detail: (id: string) => apiClient.get<ApiResponse<Redemption>, Redemption>(`/loyalty/redemptions/${encodeURIComponent(id)}`),
  ledger: (page: number) => apiClient.get<ApiResponse<PagedResponse<LedgerEntry>>, PagedResponse<LedgerEntry>>('/loyalty/ledger', { params: { page, size: 20 } }),
  execute: (command: Command, key: string) => {
    const path = command.kind === 'redeem' ? '/loyalty/redemptions' : `/loyalty/redemptions/${encodeURIComponent(command.id)}/${command.kind === 'cancel' ? 'cancel' : 'claims'}`;
    return apiClient.post<ApiResponse<Redemption>, Redemption>(path, command.payload, { headers: { 'Idempotency-Key': key }, timeout: 20_000 });
  },
};
