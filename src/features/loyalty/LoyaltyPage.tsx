import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { routes, routePaths } from '@/constants/routes';
import { AccountWorkspace } from '@/shared/components/layout/AccountWorkspace';
import { Button } from '@/shared/components/ui/Button';
import { useAuthStore } from '@/shared/stores/authStore';
import { addressService } from '@/shared/services/addressService';
import { profileService } from '@/features/profile/services/profileService';
import { queryKeys } from '@/constants/queryKeys';
import type { PagedResponse } from '@/shared/types/api.types';
import type { Address } from '@/shared/types/address.types';
import { beginIntent, clearIntent, keepIntentAfter, loadIntent, loyaltyError, type Intent } from './loyaltyIntent';
import { loyaltyService, type Catalog, type ClaimType, type Command, type Redemption, type Reward } from './loyaltyService';

const num = (n: number | null | undefined) => n == null ? 'Chưa xác minh' : n.toLocaleString('vi-VN');
const time = (value: string | null) => value ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value)) : 'Chưa ghi nhận';
const statuses: Record<string, string> = { ACCEPTED: 'Đã tiếp nhận', HANDOVER_PENDING: 'Chờ xác minh bàn giao', FULFILLED: 'Đã nhận quà', CLAIM_REQUESTED: 'Đang xem xét yêu cầu', REPLACEMENT_PENDING: 'Đang chuẩn bị quà thay thế', CANCELLED: 'Đã hủy', REFUNDED: 'Đã hoàn điểm' };
const eventLabels: Record<string, string> = { ACCEPTED: 'Đã tiếp nhận', BEGIN_HANDOVER: 'Bắt đầu bàn giao', FULFILL: 'Đã xác minh nhận quà', CANCEL: 'Hủy lượt đổi', SHOP_UNABLE: 'Shop không thể giao', REFUND: 'Hoàn điểm', EXCEPTIONAL_REFUND: 'Hoàn điểm ngoại lệ', REPLACE: 'Đổi quà thay thế', FULFILL_REPLACEMENT: 'Đã nhận quà thay thế', REJECT_CLAIM: 'Từ chối yêu cầu', REPLACEMENT_UNABLE: 'Không thể giao quà thay thế', CONFIRM_RESTOCK: 'Đã xác minh nhập lại', CLAIM_DEFECTIVE: 'Yêu cầu do quà lỗi', CLAIM_DAMAGED: 'Yêu cầu do hư hỏng', CLAIM_WRONG_ITEM: 'Yêu cầu do giao sai', CLAIM_FULFILLMENT_ERROR: 'Yêu cầu do lỗi thực hiện' };
const claimLabels: Record<ClaimType, string> = { DEFECTIVE: 'Quà lỗi', DAMAGED: 'Quà hư hỏng', WRONG_ITEM: 'Giao sai quà', FULFILLMENT_ERROR: 'Lỗi thực hiện' };
const inputClass = 'w-full min-w-0 rounded-button border border-border bg-surface px-3 py-2 text-sm';
const card = 'min-w-0 space-y-3 rounded-card border border-border bg-surface p-4 sm:p-5';

function PageButtons<T>({ data, change }: { data: PagedResponse<T>; change: (page: number) => void }) {
  return <nav aria-label="Phân trang" className="flex flex-wrap items-center gap-3"><Button variant="secondary" disabled={!data.hasPrevious} onClick={() => change(data.page - 1)}>Trang trước</Button><span>Trang {data.page + 1}/{Math.max(data.totalPages, 1)} · {data.totalItems} mục</span><Button variant="secondary" disabled={!data.hasNext} onClick={() => change(data.page + 1)}>Trang sau</Button></nav>;
}

function QueryStatus({ loading, failed, error, retry }: { loading: boolean; failed: boolean; error: unknown; retry: () => void }) {
  if (loading) return <p role="status">Đang tải dữ liệu…</p>;
  if (failed) return <div role="alert" className={card}><p>{loyaltyError(error)}</p><Button variant="secondary" onClick={retry}>Tải lại</Button></div>;
  return null;
}

function RewardConfirm({ reward, catalog, addresses, pending, submit, close }: { reward: Reward; catalog: Catalog; addresses: Address[]; pending: boolean; submit: (command: Command) => void; close: () => void }) {
  const [addressId, setAddress] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const eligible = addresses.filter(a => a.provinceCode && a.wardCode && reward.program.provinceCodes.includes(a.provinceCode));
  const allowed = reward.availableStock > 0 && catalog.availablePoints >= reward.points && catalog.recoveryPoints === 0;
  return <section aria-labelledby="loyalty-confirm-title" className={card}>
    <h2 id="loyalty-confirm-title" className="text-lg font-semibold">Xác nhận đổi một quà</h2>
    <p>{reward.name} · {num(reward.points)} điểm · Phiên bản {reward.version}</p>
    <p>Shop chịu phí giao trong vùng thí điểm. Hạn mức {reward.customerLimit} lượt mỗi khách/quà/chương trình; máy chủ kiểm tra hạn mức còn lại khi xác nhận.</p>
    <label htmlFor="loyalty-address">Địa chỉ giao quà</label>
    <select id="loyalty-address" data-testid="loyalty-address" className={inputClass} value={addressId} disabled={pending} onChange={e => { setAddress(e.target.value); setConfirmed(false); }}>
      <option value="">Chọn địa chỉ giao hợp lệ</option>{addresses.map(a => <option key={a.id} value={a.id} disabled={!eligible.some(e => e.id === a.id)}>{a.fullAddress || [a.streetAddress,a.ward,a.city].filter(Boolean).join(', ')}{eligible.some(e => e.id === a.id) ? '' : ' (ngoài vùng/chưa chuẩn hóa)'}</option>)}
    </select>
    {!eligible.length && <p role="status">Chưa có địa chỉ hợp lệ trong vùng giao. <Link className="underline" to={routePaths.profileAddressNew(routes.loyalty)}>Thêm địa chỉ</Link></p>}
    <label className="flex items-start gap-2"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} disabled={pending}/>Tôi xác nhận một quà vật lý với giá điểm trên.</label>
    <div className="flex flex-wrap gap-2"><Button data-testid="loyalty-confirm" disabled={!allowed || !confirmed || !eligible.some(a => a.id === addressId) || pending} onClick={() => submit({ kind:'redeem',payload:{ rewardId:reward.id,rewardVersion:reward.version,addressId }})}>Xác nhận đổi quà</Button><Button variant="secondary" disabled={pending} onClick={close}>Quay lại</Button></div>
  </section>;
}

function Details({ item, busy, submit }: { item: Redemption; busy: boolean; submit: (command: Command) => void }) {
  const [action, setAction] = useState<'cancel' | 'claim' | null>(null);
  const [reason, setReason] = useState('');
  const [claimType, setClaimType] = useState<ClaimType>('DEFECTIVE');
  const [documentRef, setDocument] = useState('');
  const canClaim = item.status === 'FULFILLED' && item.receivedAt && Date.now() <= new Date(item.receivedAt).getTime() + 14 * 86400_000;
  return <div className="space-y-4">
    <section className={card}><h2 className="text-lg font-semibold">{item.rewardName}</h2><p data-testid="loyalty-redemption-id" className="break-all">Mã lượt đổi: {item.redemptionId}</p><p role="status">{statuses[item.status] ?? item.status}</p><p>Điểm khi tiếp nhận: {num(item.points)}</p><p>Phiên bản quà: {item.rewardVersion}</p><p>Tiếp nhận: {time(item.acceptedAt)}</p><p>Mục tiêu bàn giao (3 ngày làm việc): {time(item.targetAt)}</p><p>Nhận thực tế: {time(item.receivedAt)}</p>{item.reviewRequired && <p className="font-medium">Cần cửa hàng xem xét tiến độ.</p>}{item.status === 'HANDOVER_PENDING' && <p>Chưa xác minh khách đã nhận. Không tự động hoàn điểm.</p>}
      {item.status === 'ACCEPTED' && <Button data-testid="loyalty-cancel" disabled={busy} variant="secondary" onClick={() => {setAction('cancel');setReason('');}}>Hủy trước bàn giao</Button>}
      {canClaim && <Button data-testid="loyalty-claim" disabled={busy} variant="secondary" onClick={() => {setAction('claim');setReason('');}}>Yêu cầu đổi hoặc hoàn</Button>}
      {item.status === 'FULFILLED' && !canClaim && <p>Đã ngoài hạn yêu cầu 14 ngày hoặc chưa có thời điểm nhận xác minh.</p>}
    </section>
    {action && !busy && ((action === 'cancel' && item.status === 'ACCEPTED') || (action === 'claim' && canClaim)) && <form className={card} onSubmit={e => { e.preventDefault(); if (!reason.trim() || (action === 'claim' && !documentRef.trim())) return; submit(action === 'cancel' ? {kind:'cancel',id:item.redemptionId,payload:{reason:reason.trim()}} : {kind:'claim',id:item.redemptionId,payload:{reason:reason.trim(),claimType,documentRef:documentRef.trim()}}); setAction(null); }}>
      <h2 className="font-semibold">{action === 'cancel' ? 'Xác nhận hủy' : 'Yêu cầu xử lý quà đã nhận'}</h2><p>{action === 'cancel' ? 'Hủy hợp lệ trước bàn giao hoàn đủ điểm và khôi phục hạn mức.' : 'Shop sẽ xác minh chứng từ và quyết định đổi hoặc hoàn theo chính sách.'}</p>
      {action === 'claim' && <><label htmlFor="claim-type">Loại yêu cầu</label><select id="claim-type" className={inputClass} value={claimType} onChange={e=>setClaimType(e.target.value as ClaimType)}>{Object.entries(claimLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><label htmlFor="loyalty-document">Mã chứng từ</label><input id="loyalty-document" value={documentRef} onChange={e=>setDocument(e.target.value)} className={inputClass} required maxLength={100}/></>}
      <label htmlFor="loyalty-reason">Lý do (không nhập dữ liệu cá nhân)</label><textarea id="loyalty-reason" className={inputClass} value={reason} onChange={e=>setReason(e.target.value)} required maxLength={500}/>
      <div className="flex flex-wrap gap-2"><Button type="submit" data-testid="loyalty-action-confirm">Xác nhận yêu cầu</Button><Button variant="secondary" onClick={()=>setAction(null)}>Quay lại</Button></div>
    </form>}
    <section className={card}><h2 className="font-semibold">Tiến độ xử lý</h2>{item.events.length === 0 ? <p>Chưa có sự kiện.</p> : <ol className="space-y-3">{item.events.map((e,i) => <li key={`${e.occurredAt}:${i}`} className="border-t border-border pt-3"><p>{eventLabels[e.action] ?? e.action} · {time(e.occurredAt)}</p><p>Điểm khả dụng trước → sau: {num(e.availableBefore)} → {num(e.availableAfter)}</p></li>)}</ol>}</section>
  </div>;
}

function AccountLoyalty({ actor }: { actor: string }) {
  const { pathname } = useLocation();
  const { redemptionId } = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const mode = redemptionId ? 'detail' : pathname === routes.loyaltyHistory ? 'history' : pathname === routes.loyaltyLedger ? 'ledger' : 'catalog';
  const [page, setPage] = useState(0);
  const [program, setProgram] = useState<string | undefined>();
  const [selectedReward, selectReward] = useState<Reward | null>(null);
  const [pending, setPending] = useState<Intent | null>(() => { try { return loadIntent(actor, sessionStorage); } catch { return null; } });
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const locked = useRef(false);
  const catalog = useQuery({ queryKey:['loyalty',actor,'catalog',page,program], queryFn:()=>loyaltyService.catalog(page,program), enabled:mode === 'catalog' });
  const programs = useQuery({ queryKey:['loyalty',actor,'programs',page], queryFn:()=>loyaltyService.catalog(page), enabled:mode === 'catalog' && Boolean(program) });
  const addresses = useQuery({queryKey:['loyalty',actor,'addresses'],queryFn:addressService.getAddresses, enabled:mode==='catalog'&&Boolean(selectedReward)});
  const history = useQuery({queryKey:['loyalty',actor,'history',page],queryFn:()=>loyaltyService.list(page), enabled:mode==='history'});
  const detail = useQuery({queryKey:['loyalty',actor,'detail',redemptionId],queryFn:()=>loyaltyService.detail(redemptionId!), enabled:mode==='detail'});
  const ledger = useQuery({queryKey:['loyalty',actor,'ledger',page],queryFn:()=>loyaltyService.ledger(page),enabled:mode==='ledger'});
  const reload = () => void client.invalidateQueries({queryKey:['loyalty',actor]});
  const execute = async (command?: Command) => {
    if (locked.current || useAuthStore.getState().user?.id !== actor) return;
    locked.current = true;setBusy(true);setMessage('');
    let intent: Intent | null = null;
    try {
      intent = loadIntent(actor, sessionStorage) ?? (command ? beginIntent(actor, command, sessionStorage) : null);
      if (!intent) return;
      setPending(intent);
      const result = await loyaltyService.execute(intent.command,intent.key);
      clearIntent(actor,sessionStorage);setPending(null);selectReward(null);
      if (useAuthStore.getState().user?.id !== actor) return;
      reload();
      void client.invalidateQueries({queryKey:queryKeys.auth.me});
      // Read current profile, not historical balance from an idempotent replay.
      void profileService.getProfile().then(profile => {
        if (useAuthStore.getState().user?.id === actor) {
          useAuthStore.getState().updateUser({loyaltyPoints:profile.loyaltyPoints,membership:profile.membership});
          client.setQueryData(queryKeys.auth.me,profile);
        }
      }).catch(()=>undefined);
      navigate(routePaths.loyaltyDetail(result.redemptionId));
      setMessage('Yêu cầu đã được ghi nhận. Đang tải trạng thái mới nhất từ máy chủ.');
    } catch (error) {
      if (intent && !keepIntentAfter(error)) { clearIntent(actor,sessionStorage);setPending(null);selectReward(null);reload(); }
      setMessage(intent ? loyaltyError(error) : 'Không thể lưu mã yêu cầu an toàn. Chưa gửi yêu cầu; vui lòng kiểm tra lưu trữ trình duyệt.');
    } finally { locked.current=false;setBusy(false); }
  };
  const switchMode = () => {setPage(0);setProgram(undefined);selectReward(null);setMessage('');};
  const choices = [...new Map((programs.data ?? catalog.data)?.rewards.items.map(r=>[r.program.id,r.program]) ?? []).values()];
  return <AccountWorkspace title="Đổi quà Loyalty" description="Đổi điểm lấy quà vật lý và theo dõi lượt đổi của bạn.">
    <nav className="mb-5 flex flex-wrap gap-3" aria-label="Loyalty"><Link to={routes.loyalty} onClick={switchMode} aria-current={mode==='catalog'?'page':undefined} className="underline">Danh mục quà</Link><Link to={routes.loyaltyHistory} onClick={switchMode} aria-current={mode==='history'?'page':undefined} className="underline">Lịch sử lượt đổi</Link><Link to={routes.loyaltyLedger} onClick={switchMode} aria-current={mode==='ledger'?'page':undefined} className="underline">Sổ điểm</Link></nav>
    {message && <p role="status" className="mb-4 rounded-card border border-border p-3">{message}</p>}
    {pending && <section className={`${card} mb-4`} aria-label="Yêu cầu đang chờ"><h2 className="font-semibold">Có yêu cầu chưa xác định kết quả</h2><p>Không tạo ý định mới trước khi biết kết quả. Thử lại sẽ gửi đúng dữ liệu và mã yêu cầu trước.</p><Button data-testid="loyalty-retry" loading={busy} onClick={()=>void execute()}>Thử lại yêu cầu cũ</Button></section>}
    {mode === 'catalog' && <div className="space-y-4">
      <QueryStatus loading={catalog.isPending} failed={catalog.isError} error={catalog.error} retry={()=>void catalog.refetch()}/>
      {!catalog.isError && catalog.data && <>
        <section className={card}><p>Điểm khả dụng: <strong data-testid="loyalty-available">{num(catalog.data.availablePoints)}</strong></p><p>Điểm chờ thu hồi: {num(catalog.data.recoveryPoints)}</p><label htmlFor="loyalty-program">Chương trình trên trang hiện tại</label><select id="loyalty-program" className={inputClass} value={program ?? ''} onChange={e=>{setProgram(e.target.value||undefined);setPage(0);selectReward(null);}}><option value="">Tất cả chương trình</option>{choices.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></section>
        {selectedReward && <><QueryStatus loading={addresses.isPending} failed={addresses.isError} error={addresses.error} retry={()=>void addresses.refetch()}/>{!addresses.isError&&addresses.data&&<RewardConfirm key={selectedReward.id+':'+selectedReward.version} reward={selectedReward} catalog={catalog.data} addresses={addresses.data} pending={Boolean(pending)||busy} submit={c=>void execute(c)} close={()=>selectReward(null)}/>}</>}
        <div className="grid gap-4 sm:grid-cols-2">{catalog.data.rewards.items.map(reward=><article className={card} key={reward.id} data-testid={`loyalty-reward-${reward.id}`}>
          {reward.imageUrl && /^https?:\/\//i.test(reward.imageUrl) && <img src={reward.imageUrl} alt="" className="aspect-video w-full rounded-card object-cover" loading="lazy"/>}<p className="text-sm text-text-secondary">{reward.program.name}</p><h2 className="break-words font-semibold">{reward.name}</h2><p>{reward.description}</p><p>{num(reward.points)} điểm · phiên bản {reward.version}</p><p>Còn {num(reward.availableStock)} suất · hạn mức {reward.customerLimit} lượt/khách</p><p className="break-words">Mã tỉnh giao: {reward.program.provinceCodes.join(', ')}</p><p>Hiệu lực: {time(reward.program.startsAt)} đến {time(reward.program.endsAt)}</p>
          <Button disabled={Boolean(pending)||busy||reward.availableStock<1||catalog.data.availablePoints<reward.points||catalog.data.recoveryPoints>0} onClick={()=>{selectReward(reward);setMessage('');}}>Chọn quà</Button><p className="text-sm">{reward.availableStock<1?'Hết quà':catalog.data.recoveryPoints>0?'Đang chờ thu hồi điểm':catalog.data.availablePoints<reward.points?'Không đủ điểm':''}</p></article>)}</div>
        {!catalog.data.rewards.items.length && <p role="status">Chưa có quà đang có hiệu lực.</p>}
        <PageButtons data={catalog.data.rewards} change={p=>{setPage(p);selectReward(null);}}/>
      </>}
    </div>}
    {mode==='history'&&<div className="space-y-4"><QueryStatus loading={history.isPending} failed={history.isError} error={history.error} retry={()=>void history.refetch()}/>{!history.isError&&history.data&&<>{history.data.items.map(item=><article className={card} key={item.redemptionId}><Link className="font-semibold underline" to={routePaths.loyaltyDetail(item.redemptionId)}>{item.rewardName}</Link><p className="break-all">{item.redemptionId}</p><p>{statuses[item.status]??item.status} · {num(item.points)} điểm · {time(item.acceptedAt)}</p></article>)}{!history.data.items.length&&<p>Chưa có lượt đổi.</p>}<PageButtons data={history.data} change={setPage}/></>}</div>}
    {mode==='detail'&&<><QueryStatus loading={detail.isPending} failed={detail.isError} error={detail.error} retry={()=>void detail.refetch()}/>{!detail.isError&&detail.data&&<Details key={detail.data.redemptionId} item={detail.data} busy={Boolean(pending)||busy} submit={c=>void execute(c)}/>}</>}
    {mode==='ledger'&&<div className="space-y-4"><QueryStatus loading={ledger.isPending} failed={ledger.isError} error={ledger.error} retry={()=>void ledger.refetch()}/>{!ledger.isError&&ledger.data&&<>{ledger.data.items.map(row=><article className={card} key={row.id}><p>{row.type === 'REDEMPTION_DEBIT' ? 'Điểm đổi quà' : row.type === 'REDEMPTION_REVERSAL' ? 'Hoàn điểm đổi quà' : row.type} · {time(row.occurredAt)}</p><p>Biến động khả dụng: {num(row.availableDelta)} · {num(row.availableBefore)} → {num(row.availableAfter)}</p><p>Điểm xét hạng: {num(row.qualifyingDelta)} · Thu hồi: {num(row.recoveryDelta)}</p>{row.redemptionId&&<Link className="break-all underline" to={routePaths.loyaltyDetail(row.redemptionId)}>Lượt đổi {row.redemptionId}</Link>}</article>)}{!ledger.data.items.length&&<p>Chưa có bút toán.</p>}<PageButtons data={ledger.data} change={setPage}/></>}</div>}
  </AccountWorkspace>;
}

export default function LoyaltyPage() {
  const actor = useAuthStore(state=>state.user?.id);
  return actor ? <AccountLoyalty key={actor} actor={actor}/> : <p>Vui lòng đăng nhập.</p>;
}
