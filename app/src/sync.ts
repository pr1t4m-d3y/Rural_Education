// Opportunistic, idempotent, consent-gated sync (PRD 9.5, F3). Ops carry stable ids so a resend is safe.
import { Platform } from 'react-native';
import { Profile, ageOf, isMinor, useStore } from './store';

export const BACKEND = Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000';

/** Under-18 profiles upload nothing until guardian consent is recorded (acceptance test 4). */
export const syncBlocked = (p: Profile) => p.consent === 'withdrawn' || (isMinor(p) && p.consent !== 'verified');

export async function syncNow(): Promise<'blocked' | 'nothing' | 'offline' | 'ok'> {
  const s = useStore.getState();
  const p = s.profiles.find((x) => x.id === s.activeId);
  if (!p) return 'nothing';
  const d = s.data[p.id];
  if (!d?.outbox.length) return 'nothing';
  if (syncBlocked(p)) { s.say(`${d.outbox.length} item(s) are waiting for guardian consent. Nothing has left this phone.`); return 'blocked'; }
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 5000);
    const ops = d.outbox.slice(0, 50).map((o, i) => ({ op_id: o.id, device_id: 'device-local', profile_id: p.id, op_type: o.type, payload: o.payload, local_seq: i, created_at_local: new Date(o.at).toISOString() }));
    const r = await fetch(`${BACKEND}/v1/sync`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops }), signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    s.patchOf(p.id, (x) => { x.outbox = x.outbox.filter((o) => !(j.acked_op_ids ?? []).includes(o.id)); });
    s.set({ lastSync: Date.now() });
    return 'ok';
  } catch {
    s.say('Saved on your phone. It will sync when the server is reachable.');
    return 'offline';
  }
}

export const syncLabel = (last: number | null) => {
  if (!last) return 'Not synced yet. Everything is saved on this phone.';
  const m = Math.round((Date.now() - last) / 60000);
  return m < 2 ? 'Synced just now' : m < 120 ? `Synced ${m} minutes ago` : `Synced ${Math.round(m / 60)} hours ago`;
};
export { ageOf };
