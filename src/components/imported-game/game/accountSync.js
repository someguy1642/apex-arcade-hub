import { supabase } from '@/integrations/supabase/client';
import { createFreshDefaultProfile } from './storage';
import { ensureTodayMissions } from './missions';
import { syncLoginStreak } from './streak';

export const SLEIGH_TOTAL_COPIES = 359;
const cache = new Map();
export function clearCloudSyncCache(uid) { if (uid) cache.delete(uid); else cache.clear(); }
function clean(profile) {
  return JSON.parse(JSON.stringify({ ...profile, infiniteCoins: false }));
}
function parse(data) {
  return { ...createFreshDefaultProfile(), ...data, infiniteCoins: false, dailyMissions: ensureTodayMissions(data.dailyMissions), loginStreak: syncLoginStreak(data.loginStreak).streak };
}
function check(error) { if (error) throw new Error(error.message); }
export async function loadCloudProfile(uid) {
  const { data, error } = await supabase.from('profiles').select('data').eq('id', uid).maybeSingle();
  check(error);
  return data ? parse(data.data) : null;
}
export async function createCloudProfile(uid, initialProfile) {
  const existing = await loadCloudProfile(uid);
  if (existing) return existing;
  const profile = clean(initialProfile);
  const { error } = await supabase.from('profiles').insert({ id: uid, data: profile });
  check(error);
  cache.set(uid, JSON.stringify(profile));
  return profile;
}
export async function saveCloudProfile(uid, profile) {
  const data = clean(profile);
  const serialized = JSON.stringify(data);
  if (cache.get(uid) === serialized) return;
  const { error } = await supabase.from('profiles').update({ data, updated_at: new Date().toISOString() }).eq('id', uid);
  check(error);
  cache.set(uid, serialized);
}
export async function syncLeaderboardEntry(uid, profile) {
  if (!Number.isFinite(profile.bestLapMs) || profile.bestLapMs < 4000 || profile.bestLapMs > 3600000) return false;
  const { data: old, error: readError } = await supabase.from('race_leaderboard').select('best_lap_ms').eq('user_id', uid).maybeSingle();
  check(readError);
  const bestLapMs = Math.min(profile.bestLapMs, old?.best_lap_ms ?? Infinity);
  const data = { uid, playerName: profile.playerName, carModel: profile.carModel, paintColor: profile.paintColor, bestLapMs, bestLapsByMap: profile.bestLapsByMap ?? {}, wins: profile.wins, cupsWon: profile.cupsWon ?? 0, racesPlayed: profile.racesPlayed };
  const { error } = await supabase.from('race_leaderboard').upsert({ user_id: uid, best_lap_ms: bestLapMs, data, updated_at: new Date().toISOString() });
  check(error);
  return true;
}
export async function fetchGlobalTop10() {
  const { data, error } = await supabase.from('race_leaderboard').select('data').order('best_lap_ms').limit(10);
  check(error);
  return (data ?? []).map(row => row.data);
}
export async function fetchChristmasSleighSupply(uid) {
  const { data, error } = await supabase.from('game_events').select('total_copies,claimed_count,migration_ready').eq('event_id', 'christmas_sleigh').single();
  check(error);
  if (!data.migration_ready) throw new Error('Existing event records must be imported before limited-edition claims reopen.');
  let userSerial = null;
  if (uid) {
    const { data: claim, error: claimError } = await supabase.from('event_claims').select('serial_number').eq('user_id', uid).eq('event_id', 'christmas_sleigh').maybeSingle();
    check(claimError);
    userSerial = claim?.serial_number ?? null;
  }
  return { totalCopies: data.total_copies, claimedCount: data.claimed_count, remaining: data.total_copies - data.claimed_count, userSerial };
}
export async function claimChristmasSleighAtomic(uid, profile) {
  const { data, error } = await supabase.rpc('claim_apex_sleigh');
  check(error);
  if (!data.ok) return data;
  const nextProfile = { ...profile, carModel: 'sleigh', unlockedCars: [...new Set([...profile.unlockedCars, 'sleigh'])], sleighSerial: data.serialNumber };
  await saveCloudProfile(uid, nextProfile);
  return { ...data, nextProfile };
}