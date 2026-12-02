import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/reset-password')({
  head: () => ({ meta: [
    { title: 'Reset Driver Password — Apex Overdrive' },
    { name: 'description', content: 'Choose a new password for your Apex Overdrive driver account.' },
    { property: 'og:title', content: 'Reset Driver Password — Apex Overdrive' },
    { property: 'og:description', content: 'Securely reset your Apex Overdrive driver password.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: ResetPassword,
});
function ResetPassword() {
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setReady(Boolean(session)));
    return () => data.subscription.unsubscribe();
  }, []);
  return <main className="flex min-h-dvh items-center justify-center bg-background px-6 text-foreground">
    <form className="w-full max-w-sm space-y-5" onSubmit={async event => {
      event.preventDefault();
      setBusy(true);
      const { error } = await supabase.auth.updateUser({ password });
      setBusy(false);
      setMessage(error ? error.message : 'Your password has been updated.');
      setDone(!error);
    }}>
      <p className="font-display text-xl">APEX OVERDRIVE</p>
      <h1 className="text-2xl font-semibold">Choose a new password</h1>
      {!ready && <p className="text-muted-foreground">Open the password reset link from your email to continue.</p>}
      {ready && !done && <><label className="block text-sm" htmlFor="new-password">New password</label><input id="new-password" type="password" autoComplete="new-password" minLength={6} required value={password} onChange={e => setPassword(e.target.value)} className="w-full rounded-md border border-input bg-background p-3" /><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</Button></>}
      {message && <p role="status">{message}</p>}
      <Link to="/" className="block text-primary">Return to Apex Overdrive</Link>
    </form>
  </main>;
}