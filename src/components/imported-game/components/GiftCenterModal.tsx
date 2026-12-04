import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Coins, Gift, Inbox, LoaderCircle, LogIn, Search, Send, Sparkles, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  GIFT_MAX_AMOUNT,
  GIFT_MIN_AMOUNT,
  GIFT_NOTE_MAX_LEN,
  GIFT_PRESET_AMOUNTS,
  GIFT_WRAP_THEMES,
  claimCreditGift,
  fetchGiftDirectory,
  fetchUserGifts,
  getGiftWrapTheme,
  sendCreditGift,
  validateGiftInput,
  type CreditGiftRecord,
  type GiftWrapStyle,
  type RacerDirectoryItem,
} from '@/lib/gifting-rules';
import { soundFX } from '../game/audio';
import { GiftOpening3DStage, type GiftAnimPhase } from './GiftOpening3DStage';

interface GiftCenterModalProps {
  authUid: string | null;
  playerName: string;
  coins: number;
  onCoinsChange: (coins: number) => void;
  onSignIn: () => void;
  onClose: () => void;
}

const dateLabel = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export function GiftCenterModal({ authUid, playerName, coins, onCoinsChange, onSignIn, onClose }: GiftCenterModalProps) {
  const [tab, setTab] = useState<'send' | 'inbox'>('send');
  const [directory, setDirectory] = useState<RacerDirectoryItem[]>([]);
  const [incoming, setIncoming] = useState<CreditGiftRecord[]>([]);
  const [sent, setSent] = useState<CreditGiftRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [query, setQuery] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [amount, setAmount] = useState('250');
  const [note, setNote] = useState('');
  const [wrapStyle, setWrapStyle] = useState<GiftWrapStyle>('crimson_gold');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [openingGift, setOpeningGift] = useState<CreditGiftRecord | null>(null);
  const [phase, setPhase] = useState<GiftAnimPhase>('idle');
  const [claimError, setClaimError] = useState('');
  const timers = useRef<number[]>([]);

  const pendingCount = incoming.filter(gift => gift.status === 'pending').length;
  const selectedRecipient = directory.find(racer => racer.user_id === recipientId);
  const filteredDirectory = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? directory.filter(racer => racer.player_name.toLowerCase().includes(needle)) : directory;
  }, [directory, query]);

  const load = useCallback(async () => {
    if (!authUid) return;
    setLoading(true); setError('');
    try {
      const [racers, gifts] = await Promise.all([fetchGiftDirectory(authUid), fetchUserGifts(authUid)]);
      setDirectory(racers); setIncoming(gifts.incoming); setSent(gifts.sent);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load gifts. Please try again.');
    } finally { setLoading(false); }
  }, [authUid]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => () => timers.current.forEach(timer => window.clearTimeout(timer)), []);

  async function submitGift() {
    if (!authUid || sending) return;
    const parsedAmount = Number(amount);
    const result = validateGiftInput({ senderId: authUid, recipientId, amount: parsedAmount, senderCoins: coins, note, wrapStyle });
    if (!result.ok) { setError(result.error); return; }
    setSending(true); setError(''); setNotice('');
    try {
      const response = await sendCreditGift({ recipientId, amount: result.amount, note: result.note读书: undefined } as never);
      // This branch is replaced below by the typed request; keeping the balance update atomic with the RPC result.
      onCoinsChange(response.newCoins);
      setSent(previous => [response.gift, ...previous]);
      setNotice(`${result.amount.toLocaleString()} CR sent to ${response.gift.recipient_name}. They can open it whenever they next sign in.`);
      setNote(''); setRecipientId(''); soundFX.playCoinPickup();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gift could not be sent. Your credits were not changed.');
    } finally { setSending(false); }
  }

  function beginOpening(gift: CreditGiftRecord) {
    if (phase === 'shaking' || phase === 'opening') return;
    setOpeningGift(gift); setPhase('shaking'); setClaimError(''); setError('');
    soundFX.ensureUnlocked(); soundFX.playAdventDoorOpen();
    timers.current.push(window.setTimeout(() => { void completeClaim(gift); }, 700));
  }

  async function completeClaim(gift: CreditGiftRecord) {
    setPhase('opening');
    try {
      const result = await claimCreditGift(gift.id);
      onCoinsChange(result.newCoins);
      soundFX.playAdventSurprise(true);
      timers.current.push(window.setTimeout(() => {
        setPhase('revealed');
        setIncoming(previous => previous.map(item => item.id === gift.id ? { ...item, status: 'claimed', claimed_at: new Date().toISOString() } : item));
      }, 650));
    } catch (cause) {
      setPhase('idle');
      setClaimError(cause instanceof Error ? cause.message : 'This gift could not be opened. Please try again.');
      void load();
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !sending && phase !== 'shaking' && phase !== 'opening') onClose(); }}>
    <DialogContent className="dark flex h-[min(760px,calc(100dvh-16px))] w-[calc(100%-16px)] max-w-3xl flex-col gap-0 overflow-hidden rounded-xl border-primary/30 bg-background p-0 text-foreground" aria-describedby="gift-description">
      <header className="flex items-start justify-between border-b border-border px-5 py-4 pr-12">
        <div><div className="flex items-center gap-2"><Gift className="size-5 text-primary" /><DialogTitle>Apex Gift Exchange</DialogTitle></div><DialogDescription id="gift-description">Send credits to any registered racer—even while they’re offline.</DialogDescription></div>
        <div className="flex items-center gap-1.5 rounded-md border border-border bg-secondary px-3 py-1.5 text-sm font-semibold"><Coins className="size-4 text-primary" />{coins.toLocaleString()} CR</div>
      </header>

      {!authUid ? <div className="grid flex-1 place-items-center p-8 text-center"><div className="max-w-sm space-y-4"><Gift className="mx-auto size-12 text-primary" /><h3 className="text-xl font-semibold">Gift credits across the grid</h3><p className="text-sm text-muted-foreground">Sign in so your gifts and credit balance stay safely linked to your driver account.</p><Button onClick={() => { onClose(); onSignIn(); }}><LogIn />Sign in to gift</Button></div></div> : openingGift ? <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto p-5 text-center">
        <GiftOpening3DStage wrapStyle={openingGift.wrap_style} phase={phase} />
        <div className="min-h-24 space-y-2"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">A gift from {openingGift.sender_name}</p>
          {phase === 'revealed' ? <><h3 className="flex items-center justify-center gap-2 text-3xl font-bold text-primary"><Sparkles />+{openingGift.amount.toLocaleString()} CR</h3>{openingGift.note && <p className="mx-auto max-w-md text-sm text-muted-foreground">“{openingGift.note}”</p>}<Button className="mt-3" onClick={() => { setOpeningGift(null); setPhase('idle'); }}><Check />Add to my balance</Button></> : <p role="status" className="text-sm text-muted-foreground">{phase === 'shaking' ? 'Something is rattling inside…' : 'Unwrapping your credits…'}</p>}
          {claimError && <><p role="alert" className="text-sm text-destructive">{claimError}</p><Button variant="outline" onClick={() => { setOpeningGift(null); setPhase('idle'); }}>Back to inbox</Button></>}
        </div>
      </div> : <>
        <nav className="flex gap-1 border-b border-border p-2" aria-label="Gift views">
          <Button variant={tab === 'send' ? 'secondary' : 'ghost'} size="sm" onClick={() => { setTab('send'); setError(''); setNotice(''); }}><Send />Send a gift</Button>
          <Button variant={tab === 'inbox' ? 'secondary' : 'ghost'} size="sm" onClick={() => { setTab('inbox'); setError(''); setNotice(''); void load(); }}><Inbox />Gift inbox{pendingCount > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{pendingCount}</span>}</Button>
        </nav>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {error && <p role="alert" className="mb-3 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          {notice && <p role="status" className="mb-3 rounded-md border border-primary/40 bg-primary/10 p-3 text-sm">{notice}</p>}
          {tab === 'send' ? <div className="grid gap-5 md:grid-cols-[1fr_0.9fr]">
            <section className="space-y-3"><div className="flex items-center justify-between"><h3 className="flex items-center gap-2 font-semibold"><Users className="size-4 text-primary" />Choose a racer</h3><Button variant="ghost" size="sm" onClick={() => void load()} disabled={loading}>Refresh</Button></div>
              <div className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Search racers" placeholder="Search driver name…" className="pl-9" value={query} onChange={event => setQuery(event.target.value)} /></div>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1" aria-label="Racer directory">
                {loading ? <p role="status" className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Loading racers…</p> : filteredDirectory.length === 0 ? <div className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">{directory.length ? 'No racer matches that name.' : 'No other registered racers yet. Gifts will appear here when more drivers join.'}</div> : filteredDirectory.map(racer => <button key={racer.user_id} type="button" aria-pressed={recipientId === racer.user_id} onClick={() => { setRecipientId(racer.user_id); setError(''); }} className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors ${recipientId === racer.user_id ? 'border-primary bg-primary/10' : 'border-border bg-card hover:bg-secondary'}`}><span className="size-3 shrink-0 rounded-full border border-foreground/20" style={{ backgroundColor: racer.paint_color }} /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{racer.player_name}</span><span className="text-xs capitalize text-muted-foreground">{racer.car_model.replaceAll('_', ' ')} · offline gifts accepted</span></span>{recipientId === racer.user_id && <Check className="size-4 text-primary" />}</button>)}
              </div>
            </section>
            <form className="space-y-4" onSubmit={event => { event.preventDefault(); void submitGift(); }}>
              <div><label htmlFor="gift-amount" className="mb-2 block text-sm font-medium">Credit amount</label><Input id="gift-amount" type="number" min={GIFT_MIN_AMOUNT} max={GIFT_MAX_AMOUNT} step={1} value={amount} onChange={event => setAmount(event.target.value)} /><div className="mt-2 grid grid-cols-4 gap-1">{GIFT_PRESET_AMOUNTS.map(preset => <Button key={preset} type="button" size="sm" variant={Number(amount) === preset ? 'secondary' : 'outline'} onClick={() => setAmount(String(preset))}>{preset}</Button>)}</div><p className="mt-1 text-xs text-muted-foreground">{GIFT_MIN_AMOUNT}–{GIFT_MAX_AMOUNT.toLocaleString()} CR per gift</p></div>
              <div><span className="mb-2 block text-sm font-medium">Gift wrap</span><div className="grid grid-cols-2 gap-2">{GIFT_WRAP_THEMES.map(theme => <button type="button" key={theme.id} aria-pressed={wrapStyle === theme.id} onClick={() => setWrapStyle(theme.id)} className={`flex items-center gap-2 rounded-md border p-2 text-xs ${wrapStyle === theme.id ? 'border-primary bg-primary/10' : 'border-border'}`}><span className="size-5 rounded-sm border-2" style={{ backgroundColor: theme.boxHex, borderColor: theme.ribbonHex }} />{theme.label}</button>)}</div></div>
              <div><label htmlFor="gift-note" className="mb-2 block text-sm font-medium">Personal note <span className="font-normal text-muted-foreground">(optional)</span></label><Textarea id="gift-note" rows={3} maxLength={GIFT_NOTE_MAX_LEN} placeholder="Good luck on the next Grand Prix!" value={note} onChange={event => setNote(event.target.value)} /><p className="mt-1 text-right text-xs text-muted-foreground">{note.length}/{GIFT_NOTE_MAX_LEN}</p></div>
              <Button type="submit" className="w-full" disabled={sending || !recipientId}>{sending ? <LoaderCircle className="animate-spin" /> : <Gift />}{sending ? 'Sending securely…' : `Send ${Number(amount) > 0 ? Number(amount).toLocaleString() : ''} CR${selectedRecipient ? ` to ${selectedRecipient.player_name}` : ''}`}</Button>
            </form>
          </div> : <div className="space-y-6"><section><h3 className="mb-3 flex items-center gap-2 font-semibold"><Inbox className="size-4 text-primary" />Received gifts</h3><div className="space-y-2">{incoming.length === 0 ? <div className="rounded-lg border border-dashed border-border p-8 text-center"><Gift className="mx-auto mb-2 size-8 text-muted-foreground" /><p className="font-medium">Your gift box is empty</p><p className="mt-1 text-sm text-muted-foreground">Gifts wait here safely, even when you’re offline.</p></div> : incoming.map(gift => <article key={gift.id} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center"><div className="flex size-11 shrink-0 items-center justify-center rounded-lg border-2" style={{ backgroundColor: getGiftWrapTheme(gift.wrap_style).boxHex, borderColor: getGiftWrapTheme(gift.wrap_style).ribbonHex }}><Gift className="size-6 text-primary-foreground" /></div><div className="min-w-0 flex-1"><p className="font-semibold">{gift.amount.toLocaleString()} CR from {gift.sender_name}</p>{gift.note && <p className="truncate text-sm text-muted-foreground" title={gift.note}>“{gift.note}”</p>}<p className="mt-1 text-xs text-muted-foreground">{dateLabel(gift.created_at)}</p></div>{gift.status === 'pending' ? <Button onClick={() => beginOpening(gift)}><Sparkles />Open gift</Button> : <span className="flex items-center gap-1 text-sm text-muted-foreground"><Check className="size-4" />Opened</span>}</article>)}</div></section>
            <section><h3 className="mb-3 font-semibold">Sent gifts</h3>{sent.length === 0 ? <p className="text-sm text-muted-foreground">You haven’t sent any gifts yet.</p> : <div className="space-y-2">{sent.map(gift => <div key={gift.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm"><span>{gift.amount.toLocaleString()} CR to <strong>{gift.recipient_name}</strong></span><span className="shrink-0 text-xs text-muted-foreground">{gift.status === 'claimed' ? 'Opened' : 'Waiting to be opened'}</span></div>)}</div>}</section>
          </div>}
        </div>
        <footer className="flex items-center justify-between border-t border-border px-4 py-2 text-xs text-muted-foreground"><span>Signed in as {playerName}</span><Button variant="ghost" size="sm" onClick={onClose}><X />Close</Button></footer>
      </>}
    </DialogContent>
  </Dialog>;
}
