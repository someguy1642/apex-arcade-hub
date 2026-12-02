import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';

export const auth = { currentUser: null };
export const googleProvider = {};
let verifiedAdminEmail = null;
export function hasVerifiedAdminRole(email) {
  return Boolean(email && verifiedAdminEmail && email.toLowerCase() === verifiedAdminEmail);
}
function adapt(user) {
  if (!user) return null;
  return { uid: user.id, email: user.email ?? null, emailVerified: Boolean(user.email_confirmed_at), displayName: user.user_metadata?.['full_name'] ?? null };
}
export function onAuthStateChanged(_auth, callback) {
  let active = true;
  let revision = 0;
  const dispatch = async (user) => {
    const current = ++revision;
    verifiedAdminEmail = null;
    if (user?.email_confirmed_at) {
      const { data } = await supabase.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin');
      if (current !== revision || !active) return;
      if (data?.length) verifiedAdminEmail = user.email?.toLowerCase() ?? null;
    }
    if (!active || current !== revision) return;
    auth.currentUser = adapt(user);
    await callback(auth.currentUser);
  };
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    if (['INITIAL_SESSION', 'SIGNED_IN', 'SIGNED_OUT', 'USER_UPDATED'].includes(event)) {
      queueMicrotask(() => { if (active) void dispatch(session?.user ?? null); });
    }
  });
  return () => { active = false; subscription.unsubscribe(); verifiedAdminEmail = null; auth.currentUser = null; };
}
function fail(error) {
  if (!error) return;
  const e = new Error(error.message);
  e.code = error.code === 'invalid_credentials' ? 'auth/invalid-credential' : error.code;
  throw e;
}
export async function signInWithEmailAndPassword(_auth, email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  fail(error);
  return { user: adapt(data.user) };
}
export async function createUserWithEmailAndPassword(_auth, email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
  fail(error);
  return { user: adapt(data.user) };
}
export async function sendEmailVerification() { /* Cloud sends the confirmation during signup. */ }
export async function sendPasswordResetEmail(_auth, email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
  fail(error);
}
export async function signInWithPopup() {
  const result = await lovable.auth.signInWithOAuth('google', { redirect_uri: window.location.origin });
  fail(result.error);
}
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  fail(error);
}