// Opportunistic, idempotent, consent-gated sync with the Vazhi Hub (PRD 9.5, F3). Ops carry stable ids so resends are safe.
import { Profile, ageOf, isMinor, useStore } from './store';
import { hubPost, refreshListings } from './hub';

/** Under-18 profiles upload nothing personal until guardian consent is recorded (acceptance test 4). */
export const syncBlocked = (p: Profile) => p.consent === 'withdrawn' || (isMinor(p) && p.consent !== 'verified');
export type SyncResult = 'blocked' | 'nothing' | 'offline' | 'ok' | 'busy';

export async function syncNow(silent = false): Promise<SyncResult> {
  const s = useStore.getState();
  if (s.syncing) return 'busy';
  const p = s.profiles.find((x) => x.id === s.activeId);
  if (!p) return 'nothing';
  const d = s.data[p.id];
  const blocked = syncBlocked(p);
  // A blocked minor only sends an anonymous id so the hub can tell us when consent is recorded. No name, no ops.
  const profile = blocked ? { id: p.id, consent: p.consent, birth_year: p.birthYear } : { id: p.id, name: p.name, avatar: p.avatar, class_level: p.classLevel, birth_year: p.birthYear, consent: p.consent, role: p.role };
  const ops = blocked ? [] : (d?.outbox ?? []).slice(0, 50).map((o, i) => ({ op_id: o.id, type: o.type, payload: o.payload, local_seq: i, created_at_local: new Date(o.at).toISOString() }));
  if (!blocked && !ops.length && silent) { refreshListings(); return 'nothing'; }
  s.set({ syncing: true });
  try {
    const r = await hubPost<any>('/v1/sync', { device_id: 'device-local', profile, ops }, 8000);
    const skew = r.server_time ? r.server_time * 1000 - Date.now() : 0;
    s.set({ lastSync: Date.now(), clockSkew: Math.abs(skew) > 86400000 ? skew : 0 });
    if (Math.abs(skew) > 86400000) s.say('Your phone clock looks wrong. Deadlines now use the server date.');
    if (r.consent === 'verified' && p.consent !== 'verified') s.updateProfile(p.id, (x) => { x.consent = 'verified'; x.consentAt = Date.now(); });
    if (r.blocked === 'withdrawn') s.updateProfile(p.id, (x) => { x.consent = 'withdrawn'; });
    if (r.acked_op_ids?.length) s.patchOf(p.id, (x) => { x.outbox = x.outbox.filter((o) => !r.acked_op_ids.includes(o.id)); });
    (r.recommendations ?? []).forEach((rc: any) => { if (!useStore.getState().recs.some((x) => x.id === rc.id)) s.mut('recs', (v) => { v.push({ id: rc.id, classId: rc.class_code, studentId: p.id, oppId: rc.opp_id, reason: rc.reason, by: rc.by, state: 'pending', at: Date.now() }); }); });
    (r.doubt_answers ?? []).forEach((a: any) => s.patchOf(p.id, (x) => { const dd = x.doubts.find((y) => y.id === a.id); if (dd) dd.answer = a.answer; }));
    refreshListings();
    if (!silent) s.say(r.blocked === 'consent' ? 'Waiting for guardian consent. Nothing personal was sent.' : r.blocked ? 'Sync is stopped for this profile.' : `Synced ${r.acked_op_ids?.length ?? 0} item(s).`);
    return r.blocked ? 'blocked' : 'ok';
  } catch {
    if (!silent) s.say(blocked ? `${d?.outbox.length ?? 0} item(s) are waiting for guardian consent. Nothing has left this phone.` : 'Saved on your phone. It will sync when the hub is reachable.');
    return blocked ? 'blocked' : 'offline';
  } finally { s.set({ syncing: false }); }
}
export const syncLabel = (last: number | null) => {
  if (!last) return 'Not synced yet. Everything is saved on this phone.';
  const m = Math.round((Date.now() - last) / 60000);
  return m < 2 ? 'Synced just now' : m < 120 ? `Synced ${m} minutes ago` : `Synced ${Math.round(m / 60)} hours ago`;
};
export { ageOf };
