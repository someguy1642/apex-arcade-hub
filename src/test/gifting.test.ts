import { describe, expect, it } from 'vitest';
import { GIFT_MAX_AMOUNT, GIFT_MIN_AMOUNT, validateGiftInput } from '@/lib/gifting-rules';

const valid = { senderId: 'sender', recipientId: 'recipient', amount: 250, senderCoins: 500, note: 'Happy racing', wrapStyle: 'crimson_gold' };

describe('credit gifting rules', () => {
  it('accepts a valid gift within the sender balance', () => {
    expect(validateGiftInput(valid)).toEqual({ ok: true, amount: 250, note: 'Happy racing', wrapStyle: 'crimson_gold' });
  });
  it('requires a minimum gift of 50 credits', () => {
    expect(GIFT_MIN_AMOUNT).toBe(50);
    expect(validateGiftInput({ ...valid, amount: 49 }).ok).toBe(false);
    expect(validateGiftInput({ ...valid, amount: 50 }).ok).toBe(true);
  });
  it('limits one gift to 100,000 credits', () => {
    expect(GIFT_MAX_AMOUNT).toBe(100_000);
    expect(validateGiftInput({ ...valid, amount: 100_001, senderCoins: 200_000 }).ok).toBe(false);
  });
  it('prevents self-gifting and spending more credits than the sender owns', () => {
    expect(validateGiftInput({ ...valid, recipientId: 'sender' }).ok).toBe(false);
    expect(validateGiftInput({ ...valid, amount: 501 }).ok).toBe(false);
  });
  it('rejects fractional credit amounts and notes over 120 characters', () => {
    expect(validateGiftInput({ ...valid, amount: 50.5 }).ok).toBe(false);
    expect(validateGiftInput({ ...valid, note: 'x'.repeat(121) }).ok).toBe(false);
  });
});
