import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { LoaderCircle, RefreshCw, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { getGuideInbox, replyToGuideQuestion } from '@/lib/game-guide-inbox.functions';

type Question = Awaited<ReturnType<typeof getGuideInbox>>['rows'][number];

export function GameGuideInbox() {
  const loadInbox = useServerFn(getGuideInbox);
  const reply = useServerFn(replyToGuideQuestion);
  const [rows, setRows] = useState<Question[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState('');

  async function load(nextPage = 0) {
    setBusy(true); setError('');
    try {
      const result = await loadInbox({ data: { page: nextPage } });
      setIsOwner(result.isOwner); setPage(nextPage); setHasMore(result.rows.length === 20);
      setRows(previous => nextPage === 0 ? result.rows : [...previous, ...result.rows]);
    } catch { setError('Could not load questions. Please refresh when ready.'); }
    finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, []);

  return <section className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4" aria-label="Guide questions">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-semibold">{isOwner ? 'Owner inbox' : 'My questions'}</h3>
      <Button variant="ghost" size="icon" title="Refresh questions" aria-label="Refresh questions" disabled={busy} onClick={() => void load()}><RefreshCw /></Button>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!busy && !rows.length && <p className="text-sm text-muted-foreground">No questions yet.</p>}
    {rows.map(row => <article key={row.id} className="space-y-3 border-b border-border pb-4">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><time>{new Date(row.created_at).toLocaleDateString()}</time><span>{row.response ? 'Answered' : 'Awaiting owner'}</span></div>
      <p className="whitespace-pre-wrap break-words text-sm font-semibold">{row.question}</p>
      {isOwner && row.guide_answer && <details className="text-sm text-muted-foreground"><summary className="cursor-pointer">Guide’s answer</summary><p className="mt-2 whitespace-pre-wrap break-words">{row.guide_answer}</p></details>}
      {row.response && <div className="border-l-2 border-primary pl-3"><p className="mb-1 text-xs font-semibold text-primary">Game owner</p><p className="whitespace-pre-wrap break-words text-sm">{row.response}</p></div>}
      {isOwner && <form className="space-y-2" onSubmit={async event => {
        event.preventDefault(); const response = drafts[row.id]?.trim(); if (!response || saving) return;
        setSaving(row.id); setError('');
        try {
          await reply({ data: { id: row.id, response } });
          setRows(previous => previous.map(item => item.id === row.id ? { ...item, response, answered_at: new Date().toISOString() } : item));
          setDrafts(previous => ({ ...previous, [row.id]: '' }));
        } catch { setError('The reply could not be saved. Your draft is preserved.'); }
        finally { setSaving(''); }
      }}>
        <Textarea aria-label="Owner reply" placeholder="Reply to this driver…" maxLength={4000} value={drafts[row.id] ?? ''} onChange={event => setDrafts(previous => ({ ...previous, [row.id]: event.target.value }))} />
        <Button type="submit" size="sm" disabled={Boolean(saving) || !drafts[row.id]?.trim()}><Send />{saving === row.id ? 'Saving…' : 'Send reply'}</Button>
      </form>}
    </article>)}
    {busy && <LoaderCircle className="mx-auto animate-spin text-primary" aria-label="Loading questions" />}
    {hasMore && <Button variant="outline" disabled={busy} onClick={() => void load(page + 1)}>Load more</Button>}
  </section>;
}