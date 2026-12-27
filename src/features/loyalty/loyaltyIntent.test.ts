import { describe, expect, it, vi } from 'vitest';
import { beginIntent, clearIntent, keepIntentAfter, loadIntent, loyaltyError } from './loyaltyIntent';
import type { Command } from './loyaltyService';

vi.mock('@/shared/utils/createIdempotencyKey', () => ({createIdempotencyKey: vi.fn(() => 'loyalty-fixture-key')}));
const storage = () => {
  const values = new Map<string,string>();
  return {getItem: (key:string) => values.get(key) ?? null, setItem: (key:string,value:string) => {values.set(key,value);}, removeItem: (key:string) => {values.delete(key);}};
};
const redeem: Command = {kind:'redeem',payload:{rewardId:'reward',rewardVersion:2,addressId:'address'}};
const error = (status: number, code: string) => Object.assign(new Error(code),{status,code});
describe('customer Loyalty command recovery',()=>{
  it('reuses the exact originally confirmed payload and key after a lost response or duplicate click',()=>{
    const store = storage();
    const first = beginIntent('customer',redeem,store);
    const second = beginIntent('customer',{kind:'redeem',payload:{...redeem.payload,rewardVersion:3}},store);
    expect(second).toEqual(first);
    expect(loadIntent('customer',store)).toEqual(first);
    expect(keepIntentAfter(new Error('network timeout'))).toBe(true);
  });
  it('isolates account storage and clears only after a confirmed receipt',()=>{
    const store=storage();
    const first=beginIntent('a',redeem,store);
    const second=beginIntent('b',{kind:'cancel',id:'different',payload:{reason:'fixture'}},store);
    expect(first.command).not.toEqual(second.command);
    clearIntent('a',store);
    expect(loadIntent('a',store)).toBeNull();
    expect(loadIntent('b',store)).toEqual(second);
  });
  it.each([[500,'INTERNAL_SERVER_ERROR'],[409,'IDEMPOTENCY_REQUEST_IN_PROGRESS'],[409,'IDEMPOTENCY_KEY_CONFLICT'],[401,'UNAUTHORIZED'],[403,'FORBIDDEN']])('preserves an unresolved command on HTTP %s %s',(status,code)=> {
    expect(keepIntentAfter(error(status,code))).toBe(true);
  });
  it('allows a fresh confirmed command after a definitive conflict or insufficient points',()=>{
    expect(keepIntentAfter(error(409,'OPTIMISTIC_LOCK_CONFLICT'))).toBe(false);
    expect(keepIntentAfter(error(409,'LOYALTY_INSUFFICIENT_POINTS'))).toBe(false);
    expect(loyaltyError(error(409,'LOYALTY_INSUFFICIENT_POINTS'))).toMatch(/Không đủ điểm/i);
  });
  it('fails closed before sending if durable intent cannot be written',()=>{
    const store=storage();
    expect(()=>beginIntent('customer',redeem,{...store,setItem:()=>{throw new Error('storage denied');}})).toThrow();
  });
});
