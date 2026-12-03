import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { BookOpen, Car, CalendarDays, Wrench, Send, LoaderCircle, Inbox, MessageSquare, ArrowUpRight, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { askGameGuide } from '@/lib/game-guide.functions';
import { sendGuideQuestion } from '@/lib/game-guide-inbox.functions';
import { guideQuestionSchema } from '@/lib/game-guide-schema';
import type { GuideDriver } from '@/lib/game-guide-knowledge';
import { GameGuideInbox } from './GameGuideInbox';

interface DriverProfile {
  carModel: string; coins: number; upgrades: GuideDriver['upgrades'];
  tuning?: GuideDriver['tuning']; adventOpenedDays?: number[];
}
interface Message {
  id: number; role: 'user' | 'assistant'; content: string;
  question?: string; needsOwner?: boolean; followUp?: string; sources?: string[]; sent?: boolean;
}

export function GameGuide({ profile, signedIn, onSignIn }: { profile: DriverProfile; signedIn: boolean; onSignIn: () => void }) {
  const ask = useServerFn(askGameGuide);
  const sendToOwner = useServerFn(sendGuideQuestion);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'chat' | 'inbox'>('chat');
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState<number | null>(null);
  const [error, setError] = useState('');
  const nextId = useRef(1);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages, busy, open]);
  useEffect(() => { if (!signedIn) { setMessages([]); setDraft(''); setView('chat'); } }, [signedIn]);

  async function submit(question = draft) {
    if (busy || !signedIn || !question.trim()) return;
    const now = new Date();
    const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const data = guideQuestionSchema.safeParse({
      question: question.trim(), history: messages.slice(-12).map(message => ({ role: message.role, content: message.content })),
      driver: { carModel: profile.carModel, coins: profile.coins, upgrades: profile.upgrades, tuning: profile.tuning ?? { gearRatio: 0, suspension: 0, downforce: 0 }, adventOpenedDays: profile.adventOpenedDays ?? [], localDate },
    });
    if (!data.success) { setError('Please enter a question of up to 1,200 characters.'); return; }
    setBusy(true); setError('');
    const userId = nextId.current++;
    setMessages(previous => [...previous, { id: userId, role: 'user', content: data.data.question }]);
    setDraft('');
    try {
      const result = await ask({ data: data.data });
      if (!result.ok) {
        setError(result.error); setDraft(data.data.question);
        setMessages(previous => previous.filter(message => message.id !== userId));
        return;
      }
      setMessages(previous => [...previous, { id: nextId.current++, role: 'assistant', content: result.answer, question: data.data.question, needsOwner: result.needsOwner, followUp: result.followUp, sources: result.sources }]);
    } catch {
      setError('Could not reach the guide. Your question is preserved. Sign in again if your session has expired.');
      setDraft(data.data.question); setMessages(previous => previous.filter(message => message.id !== userId));
    } finally { setBusy(false); }
  }

  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><Button variant="outline" className="dark h-9 border-primary/60 bg-background text-foreground text-xs" title="Ask the AI game guide"><BookOpen />AI Guide</Button></DialogTrigger>
    <DialogContent className="dark game-guide-dialog flex w-[calc(100%-1rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-lg p-0 text-foreground" aria-describedby="guide-description">
      <header className="border-b border-border px-4 pb-3 pt-4 pr-12">
        <div className="mb-1 flex items-center gap-2"><BookOpen className="size-5 text-primary" /><DialogTitle className="tracking-normal">Apex Pit Engineer</DialogTitle></div>
        <DialogDescription id="guide-description">Cars · Upgrades · Advent 24</DialogDescription>
      </header>
      {signedIn ? <>
        <nav className="flex gap-1 border-b border-border p-2" aria-label="Guide views">
          <Button variant={view === 'chat' ? 'secondary' : 'ghost'} size="sm" onClick={() => setView('chat')} aria-pressed={view === 'chat'}><MessageSquare />Guide</Button>
          <Button variant={view === 'inbox' ? 'secondary' : 'ghost'} size="sm" onClick={() => setView('inbox')} aria-pressed={view === 'inbox'}><Inbox />Questions & replies</Button>
        </nav>
        {view === 'inbox' ? <GameGuideInbox /> : <>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" role="log" aria-label="Guide conversation" aria-live="polite">
            {!messages.length && <div className="space-y-4 py-3">
              <p className="text-lg font-semibold">Ready for your next lap?</p>
              <p className="text-sm text-muted-foreground">What would you like to know, driver?</p>
              <div className="grid gap-2">
                <Button variant="outline" className="h-auto justify-start whitespace-normal py-3 text-left" disabled={busy} onClick={() => void submit('Which car should I buy next with my credits?')}><Car />Choose my next car</Button>
                <Button variant="outline" className="h-auto justify-start whitespace-normal py-3 text-left" disabled={busy} onClick={() => void submit('Which upgrade should I buy first for my current car?')}><Wrench />Plan my upgrades</Button>
                <Button variant="outline" className="h-auto justify-start whitespace-normal py-3 text-left" disabled={busy} onClick={() => void submit('Where is Advent 24 and which door can I open today? What happens on December 24?')}><CalendarDays />Explore the Advent Calendar</Button>
              </div>
            </div>}
            {messages.map(message => <article key={message.id} className={message.role === 'user' ? 'border-l-2 border-primary pl-3' : 'space-y-2'}>
              <p className="mb-1 text-xs font-semibold text-muted-foreground">{message.role === 'user' ? 'You' : 'Pit Engineer'}</p>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.content}</p>
              {message.followUp && <p className="whitespace-pre-wrap break-words text-sm font-medium text-primary">{message.followUp}</p>}
              {message.sources?.length ? <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">Game information used</summary><p className="mt-1">{message.sources.join(' · ')}</p></details> : null}
              {message.role === 'assistant' && message.question && <Button variant={message.needsOwner ? 'outline' : 'ghost'} size="sm" className="max-w-full whitespace-normal text-xs" disabled={message.sent || sending !== null} onClick={async () => {
                if (!message.question || sending !== null) return;
                setSending(message.id); setError('');
                try {
                  await sendToOwner({ data: { question: message.question, guideAnswer: message.content } });
                  setMessages(previous => previous.map(item => item.id === message.id ? { ...item, sent: true } : item));
                } catch { setError('Your question could not be sent. It is still in this chat.'); }
                finally { setSending(null); }
              }}><ArrowUpRight />{message.sent ? 'Sent to owner · reply in Questions' : sending === message.id ? 'Sending…' : 'Ask the game owner'}</Button>}
            </article>)}
            {busy && <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Checking your garage and game rules…</div>}
            <div ref={end} />
          </div>
          <form className="space-y-2 border-t border-border p-3" onSubmit={event => { event.preventDefault(); void submit(); }}>
            {error && <p role="alert" className="break-words text-xs text-destructive">{error}</p>}
            <div className="flex items-end gap-2"><Textarea aria-label="Ask the game guide" placeholder="Ask your pit engineer…" maxLength={1200} rows={2} className="max-h-28 min-h-16 resize-none" value={draft} onChange={event => setDraft(event.target.value)} /><Button type="submit" size="icon" aria-label="Send question" title="Send question" disabled={busy || !draft.trim()}><Send /></Button></div>
          </form>
        </>}
      </> : <div className="space-y-4 p-5"><p className="text-sm text-muted-foreground">Sign in to talk to your pit engineer and keep owner replies private.</p><Button onClick={() => { setOpen(false); onSignIn(); }}><LogIn />Sign in to ask</Button></div>}
    </DialogContent>
  </Dialog>;
}