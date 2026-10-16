// Client for the Vazhi Hub (open API server). Everything works offline; the hub adds sync, speech-to-text, grounded AI and partner listings.
import { Platform } from 'react-native';
import { useStore } from './store';

export const defaultHub = () => (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000');
export const hubBase = () => (useStore.getState().hubUrl || defaultHub()).replace(/\/$/, '');

export async function hubFetch<T = any>(path: string, init: RequestInit = {}, ms = 8000): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(hubBase() + path, { ...init, signal: ctl.signal, headers: { ...(init.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...(init.headers || {}) } });
    if (!r.ok) throw Object.assign(new Error(String(r.status)), { status: r.status, body: await r.text().catch(() => '') });
    useStore.getState().set({ hubOnline: true });
    return (await r.json()) as T;
  } catch (e: any) {
    if (!e.status) useStore.getState().set({ hubOnline: false });
    throw e;
  } finally { clearTimeout(t); }
}
export const hubPost = <T = any>(path: string, body: any, ms?: number) => hubFetch<T>(path, { method: 'POST', body: JSON.stringify(body) }, ms);

/** Refresh partner listings from the hub (cached for offline). */
export async function refreshListings() {
  try {
    const list = await hubFetch<any[]>('/v1/listings', {}, 5000);
    useStore.getState().set({ listings: list });
    return true;
  } catch { return false; }
}
