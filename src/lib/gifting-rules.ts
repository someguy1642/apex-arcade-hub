import { supabase } from '@/integrations/supabase/client';

export const GIFT_MIN_AMOUNT = 50;
export const GIFT_MAX_AMOUNT = 100_000;
export const GIFT_NOTE_MAX_LEN = 120;
export const GIFT_PRESET_AMOUNTS = [100, 250, 500, 1000] as const;

export type GiftWrapStyle = 'crimson_gold' | 'frost_emerald' | 'royal_obsidian' | 'candy_stripe';

export interface GiftWrapTheme {
  id: GiftWrapStyle;
  label: string;
  boxHex: string;
  ribbonHex: string;
  glowHex: string;
}

export const GIFT_WRAP_THEMES: GiftWrapTheme[] = [
  { id: 'crimson_gold', label: 'Crimson Gold', boxHex: '#b91c3a', ribbonHex: '#fbbf24', glowHex: '#fde047' },
  { id: 'frost_emerald', label: 'Frost Emerald', boxHex: '#047857', ribbonHex: '#e2e8f0', glowHex: '#6ee7b7' },
  { id: 'royal_obsidian', label: 'Royal Obsidian', boxHex: '#1e1b4b', ribbonHex: '#f59e0b', glowHex: '#38bdf8' },
  { id: 'candy_stripe', label: 'Candy Rose', boxHex: '#be185d', ribbonHex: '#fef3c7', glowHex: '#fb7185' },
];

export interface RacerDirectoryItem {
  user_id: string;
  player_name: string;
  paint_color: string;
  car_model: string;
  updated_at: string;
}

export interface CreditGiftRecord {
  id: string;
  sender_id: string;
  sender_name: string;
  recipient_id: string;
  recipient_name: string;
  amount: number;
  note: string;
  wrap_style: GiftWrapStyle;
  status: 'pending' | 'claimed';
  created_at: string;
  claimed_at: string | null;
}

export function getGiftWrapTheme(style?: string | null): GiftWrapTheme {
  return GIFT_WRAP_THEMES.find((t) => t.id === style) ?? GIFT_WRAP_THEMES[0]!;
}

export function validateGiftInput(input: {
  senderId: string;
  recipientId: string;
  amount: number;
  senderCoins: number;
  note?: string;
  wrapStyle?: string;
}): { ok: true; amount: number; note: string; wrapStyle: GiftWrapStyle } | { ok: false; error: string } {
  if (!input.senderId) return { ok: false, error: 'Sign in with a verified account to send gifts.' };
  if (!input.recipientId) return { ok: false, error: 'Select a player to send credits to.' };
  if (input.senderId === input.recipientId) return { ok: false, error: 'You cannot send a gift to yourself.' };
  if (!Number.isFinite(input.amount) || !Number.isInteger(input.amount)) {
    return { ok: false, error: 'Enter a whole number of credits.' };
  }
  if (input.amount < GIFT_MIN_AMOUNT || input.amount > GIFT_MAX_AMOUNT) {
    return { ok: false, error: `Gift amount must be between ${GIFT_MIN_AMOUNT} and ${GIFT_MAX_AMOUNT.toLocaleString()} CR.` };
  }
  if (!Number.isFinite(input.senderCoins) || input.senderCoins < input.amount) {
    return { ok: false, error: `Not enough credits (you have ${Math.max(0, Math.floor(input.senderCoins || 0))} CR).` };
  }
  const cleanNote = (input.note ?? '').trim();
  if (cleanNote.length > GIFT_NOTE_MAX_LEN) {
    return { ok: false, error: `Note must be ${GIFT_NOTE_MAX_LEN} characters or fewer.` };
  }
  const validWrap = GIFT_WRAP_THEMES.find((t) => t.id === (input.wrapStyle ?? 'crimson_gold'));
  if (!validWrap) return { ok: false, error: 'Choose a valid gift wrap style.' };
  return { ok: true, amount: input.amount, note: cleanNote, wrapStyle: validWrap.id };
}

export async function fetchGiftDirectory(currentUid: string): Promise<RacerDirectoryItem[]> {
  const { data, error } = await supabase
    .from('racer_directory')
    .select('user_id, player_name, paint_color, car_model, updated_at')
    .neq('user_id', currentUid)
    .order('updated_at', { ascending: false })
    .limit(60);
  if (error) throw new Error(error.message);
  return (data ?? []) as RacerDirectoryItem[];
}

export async function fetchUserGifts(currentUid: string): Promise<{
  incoming: CreditGiftRecord[];
  sent: CreditGiftRecord[];
}> {
  const { data, error } = await supabase
    .from('credit_gifts')
    .select('*')
    .or(`recipient_id.eq.${currentUid},sender_id.eq.${currentUid}`)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as CreditGiftRecord[];
  return {
    incoming: rows.filter((r) => r.recipient_id === currentUid),
    sent: rows.filter((r) => r.sender_id === currentUid),
  };
}

export async function sendCreditGift(params: {
  recipientId: string;
  amount: number;
  note: string;
  wrapStyle: GiftWrapStyle;
}): Promise<{ ok: true; newCoins: number; gift: CreditGiftRecord }> {
  const { data, error } = await supabase.rpc('send_credit_gift', {
    p_recipient_id: params.recipientId,
    p_amount: params.amount,
    p_note: params.note,
    p_wrap_style: params.wrapStyle,
  });
  if (error) throw new Error(error.message);
  const res = data as unknown as { ok: boolean; newCoins: number; gift: CreditGiftRecord };
  return { ok: true, newCoins: res.newCoins, gift: res.gift };
}

export async function claimCreditGift(giftId: string): Promise<{ ok: true; amount: number; newCoins: number }> {
  const { data, error } = await supabase.rpc('claim_credit_gift', { p_gift_id: giftId });
  if (error) throw new Error(error.message);
  const res = data as unknown as { ok: boolean; amount: number; newCoins: number };
  return { ok: true, amount: res.amount, newCoins: res.newCoins };
}