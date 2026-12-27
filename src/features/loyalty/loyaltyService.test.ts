import { describe, expect, it, vi } from 'vitest';
import { loyaltyService } from './loyaltyService';

const {get,post} = vi.hoisted(() => ({get:vi.fn(),post:vi.fn()}));
vi.mock('@/shared/lib/axios',()=>({apiClient:{get,post}}));
describe('Loyalty Backend #132 API contract',()=>{
  it('reads real catalog, own redemptions, detail and ledger endpoints',()=>{
    loyaltyService.catalog(2,'program');
    expect(get).toHaveBeenLastCalledWith('/loyalty/rewards',{params:{page:2,size:20,programId:'program'}});
    loyaltyService.list(0);
    expect(get).toHaveBeenLastCalledWith('/loyalty/redemptions',{params:{page:0,size:20}});
    loyaltyService.detail('redemption');
    expect(get).toHaveBeenLastCalledWith('/loyalty/redemptions/redemption');
    loyaltyService.ledger(1);
    expect(get).toHaveBeenLastCalledWith('/loyalty/ledger',{params:{page:1,size:20}});
  });
  it('posts exact immutable intent and same key on retry',()=>{
    const command={kind:'redeem' as const,payload:{rewardId:'reward',rewardVersion:2,addressId:'address'}};
    loyaltyService.execute(command,'key');
    loyaltyService.execute(command,'key');
    expect(post.mock.calls[post.mock.calls.length-1]).toEqual(['/loyalty/redemptions',command.payload,{headers:{'Idempotency-Key':'key'},timeout:20000}]);
    expect(post.mock.calls[post.mock.calls.length-2]).toEqual(post.mock.calls[post.mock.calls.length-1]);
  });
  it('uses dedicated cancellation and claim endpoints',()=>{
    loyaltyService.execute({kind:'cancel',id:'redemption',payload:{reason:'fixture'}},'k1');
    expect(post).toHaveBeenLastCalledWith('/loyalty/redemptions/redemption/cancel',{reason:'fixture'},{headers:{'Idempotency-Key':'k1'},timeout:20000});
    const payload={reason:'fixture',claimType:'DEFECTIVE' as const,documentRef:'fixture-proof'};
    loyaltyService.execute({kind:'claim',id:'redemption',payload},'k2');
    expect(post).toHaveBeenLastCalledWith('/loyalty/redemptions/redemption/claims',payload,{headers:{'Idempotency-Key':'k2'},timeout:20000});
  });
});
