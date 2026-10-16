import { create } from 'zustand';
import * as FS from 'expo-file-system';
import * as Secure from 'expo-secure-store';
import { Attempt, Attrs, Reaction, Signals, isMastered, masteryScore } from './engine';
import { Module, SEED_MODULES } from './community';

export type Role = 'student' | 'peer_tutor' | 'teacher';
export interface Profile {
  id: string; name: string; avatar: string; classLevel: number; birthYear: number;
  role: Role; udise?: string; // teachers: school UDISE code, approval pending in this offline build
  pin?: string; // salted hash; protects from siblings, not from adults who control the phone
  consent: 'guest' | 'verified' | 'withdrawn';
  consentBy?: string; consentAt?: number; deleteAt?: number; demo?: boolean;
}
export interface Doubt { id: string; conceptId: string; classCode?: string; text: string; at: number; answer?: string }
export interface PData {
  signals: Signals | null;
  talk: { step: number; picks: Record<string, number[]>; other: string } | null; // resumable guided conversation
  tryit: Record<string, { reaction: Reaction; score: number }>;
  attempts: Attempt[];
  eligibility: Attrs; // non-sensitive; income and category live in SecureStore
  checklist: Record<string, { done: string[]; status: 'none' | 'planning' | 'applied'; appliedAt?: number; remind?: boolean }>;
  outbox: { id: string; type: string; payload: any; at: number }[];
  hideSkills: string[]; // concept ids the student hides on the Door Card
  enrol: Record<string, { downloaded: number[]; done: number[]; source: 'free' | 'paid' | 'sponsor'; score?: number }>;
  doubts: Doubt[];
  endorsements: { by: string; text: string; at: number }[];
  demand: string[]; // concepts the student asked a class for
  reminder: { on: boolean; hour: number };
  viewed: string[]; // careers opened (explored)
  interested: string[]; // partner listings the student asked about
  mentorQs: { id: string; mentorId: string; text: string; state: 'waiting' | 'approved'; at: number }[];
  talkStartedAt: number | null;
  subs: string[]; // teacher ids the student subscribes to
}
export interface ClassRec {
  id: string; code: string; name: string; teacherId: string; teacherKey: string; members: string[];
  attested: Record<string, { at: number; by: string }>;
  group?: { qid: string; conceptId: string; counts: number[]; at: number }[];
}
export interface Rec { id: string; classId: string; studentId: string; oppId: string; reason: string; by: string; state: 'pending' | 'accepted' | 'declined'; at: number }

const emptyData = (): PData => ({
  signals: null, talk: null, tryit: {}, attempts: [], eligibility: {}, checklist: {}, outbox: [],
  hideSkills: [], enrol: {}, doubts: [], endorsements: [], demand: [], reminder: { on: false, hour: 18 }, viewed: [], interested: [], mentorQs: [], talkStartedAt: null, subs: [],
});

export type Tab = 'home' | 'discover' | 'learn' | 'jobs' | 'classes';
export interface Route { name: string; params?: any }

interface State {
  ready: boolean;
  lang: string; // language the student wants to HEAR. All text on screen stays English.
  voiceFirst: boolean; privateMode: boolean; dataSaver: boolean;
  packs: string[]; // language packs installed for offline audio
  profiles: Profile[]; activeId: string | null; locked: boolean;
  data: Record<string, PData>;
  classes: ClassRec[]; recs: Rec[]; modules: Module[];
  tcache: Record<string, string>;
  tab: Tab; stack: Route[]; toast: string | null;
  sens: Record<string, { income?: number; category?: string }>; // decrypted copy, never written to the JSON file
  lastSync: number | null;
  hubUrl: string; hubOnline: boolean | null; listings: any[]; syncing: boolean; clockSkew: number; askOpen: boolean; askSeed: string; fabHide: boolean;

  set: (p: Partial<State>) => void;
  addProfile: (p: Profile) => void;
  selectProfile: (id: string | null) => void;
  updateProfile: (id: string, fn: (p: Profile) => void) => void;
  removeProfile: (id: string) => void;
  patch: (fn: (d: PData) => void) => void;
  patchOf: (id: string, fn: (d: PData) => void) => void;
  mut: <K extends 'classes' | 'recs' | 'modules'>(k: K, fn: (v: State[K]) => void) => void;
  recordAttempt: (a: Attempt) => void;
  saveTryit: (family: string, reaction: Reaction, score: number) => void;
  setSensitive: (k: 'income' | 'category', v: any) => void;
  cacheTranslations: (m: Record<string, string>) => void;
  go: (tab: Tab) => void;
  push: (name: string, params?: any) => void;
  back: () => boolean;
  say: (msg: string) => void;
  enqueue: (type: string, payload: any) => void;
}

const FILE = (FS.documentDirectory ?? '') + 'vazhi-state.json';
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
let timer: any;
const persist = (s: State) => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const { lang, voiceFirst, privateMode, dataSaver, packs, profiles, activeId, data, classes, recs, modules, tcache, lastSync, hubUrl, listings } = s;
    FS.writeAsStringAsync(FILE, JSON.stringify({ lang, voiceFirst, privateMode, dataSaver, packs, profiles, activeId, data, classes, recs, modules, tcache, lastSync, hubUrl, listings })).catch(() => {});
  }, 400);
};

export const useStore = create<State>((set, get) => ({
  ready: false, lang: 'en', voiceFirst: true, privateMode: false, dataSaver: true, packs: [],
  profiles: [], activeId: null, locked: false, data: {}, classes: [], recs: [], modules: SEED_MODULES, tcache: {},
  tab: 'home', stack: [], toast: null, sens: {}, lastSync: null, hubUrl: '', hubOnline: null, listings: [], syncing: false, clockSkew: 0, askOpen: false, askSeed: '', fabHide: false,

  set: (p) => set(p),
  addProfile: (p) => set((s) => ({ profiles: [...s.profiles, p], data: { ...s.data, [p.id]: emptyData() }, activeId: p.id, locked: false, tab: p.role === 'student' ? 'discover' : 'home', stack: [] })),
  selectProfile: (activeId) => {
    set({ activeId, locked: false, tab: 'home', stack: [] });
    if (activeId) Secure.getItemAsync(`vazhi.sens.${activeId}`).then((v) => v && set((s) => ({ sens: { ...s.sens, [activeId]: JSON.parse(v) } }))).catch(() => {});
  },
  updateProfile: (id, fn) => set((s) => ({ profiles: s.profiles.map((p) => { if (p.id !== id) return p; const c = clone(p); fn(c); return c; }) })),
  removeProfile: (id) => {
    Secure.deleteItemAsync(`vazhi.sens.${id}`).catch(() => {});
    set((s) => {
      const { [id]: _d, ...data } = s.data;
      const { [id]: _s, ...sens } = s.sens;
      return {
        profiles: s.profiles.filter((p) => p.id !== id), data, sens, activeId: s.activeId === id ? null : s.activeId,
        classes: s.classes.map((c) => ({ ...c, members: c.members.filter((m) => m !== id) })), recs: s.recs.filter((r) => r.studentId !== id),
      };
    });
  },
  patchOf: (id, fn) => set((s) => {
    const d = clone(s.data[id] ?? emptyData());
    fn(d);
    return { data: { ...s.data, [id]: d } };
  }),
  patch: (fn) => { const id = get().activeId; if (id) get().patchOf(id, fn); },
  mut: (k, fn) => set((s) => { const v = clone(s[k]); fn(v as any); return { [k]: v } as any; }),
  recordAttempt: (a) => get().patch((d) => { d.attempts.push(a); d.outbox.push({ id: `${a.at}-${a.questionId}`, type: 'RECORD_ATTEMPT', payload: { question_id: a.questionId, concept_id: a.conceptId, option_id: a.optionId, tag: a.tag, is_correct: a.correct, time_taken_ms: a.ms, hint_used: a.hint }, at: a.at }); }),
  saveTryit: (family, reaction, score) => get().patch((d) => { d.tryit[family] = { reaction, score }; d.outbox.push({ id: `${Date.now()}-${family}`, type: 'RECORD_TRYIT', payload: { family, reaction, performance_band: score >= 67 ? 'HIGH' : score >= 34 ? 'MEDIUM' : 'LOW' }, at: Date.now() }); }),
  setSensitive: (k, v) => {
    const id = get().activeId;
    if (!id) return;
    const next = { ...(get().sens[id] ?? {}), [k]: v };
    set((s) => ({ sens: { ...s.sens, [id]: next } }));
    Secure.setItemAsync(`vazhi.sens.${id}`, JSON.stringify(next)).catch(() => {}); // Android Keystore-backed
  },
  cacheTranslations: (m) => set((s) => ({ tcache: { ...s.tcache, ...m } })),
  go: (tab) => set({ tab, stack: [] }),
  push: (name, params) => set((s) => ({ stack: [...s.stack, { name, params }] })),
  back: () => {
    if (!get().stack.length) return false;
    set((s) => ({ stack: s.stack.slice(0, -1) }));
    return true;
  },
  enqueue: (type, payload) => get().patch((d) => { d.outbox.push({ id: newId('op'), type, payload, at: Date.now() }); }),
  say: (toast) => { set({ toast }); setTimeout(() => get().toast === toast && set({ toast: null }), 3400); },
}));

useStore.subscribe(persist);

export async function loadState() {
  try {
    const saved = JSON.parse(await FS.readAsStringAsync(FILE));
    const own = (saved.modules ?? []).filter((m: Module) => m.source === 'user');
    // Migrate state saved by older builds so nothing crashes on missing fields.
    saved.profiles = (saved.profiles ?? []).map((p: any) => ({ role: 'student', birthYear: new Date().getFullYear() - 15, ...p, consent: p.consent === 'verified' || p.consent === 'withdrawn' ? p.consent : 'guest' }));
    saved.classes = (saved.classes ?? []).map((c: any) => ({ teacherKey: Math.random().toString(36).slice(2, 10), ...c }));
    saved.data = Object.fromEntries(Object.entries(saved.data ?? {}).map(([k, v]: any) => [k, { ...emptyData(), ...v, signals: v.signals ? { canStudyYears: 4, canRelocate: 'maybe', familyExpectation: [], homeHelpers: [], freeText: [], updatedBy: 'guided', ...v.signals } : null, attempts: (v.attempts ?? []).map((a: any) => ({ optionId: '', ms: 0, ...a })) }]));
    useStore.setState({ ...saved, classes: saved.classes ?? [], recs: saved.recs ?? [], modules: [...SEED_MODULES, ...own], ready: true, locked: false });
    if (saved.activeId) useStore.getState().selectProfile(saved.activeId);
  } catch {
    useStore.setState({ ready: true });
  }
}

export const useProfile = () => useStore((s) => s.profiles.find((p) => p.id === s.activeId) ?? null);
const EMPTY = emptyData();
export const useData = (): PData => useStore((s) => (s.activeId && s.data[s.activeId]) || EMPTY);
export const useSens = () => useStore((s) => (s.activeId ? s.sens[s.activeId] : undefined) ?? {});

export const ageOf = (p: Profile) => new Date().getFullYear() - p.birthYear;
export const isMinor = (p: Profile) => ageOf(p) < 18;

export function conceptMastery(attempts: Attempt[], conceptId: string) {
  const list = attempts.filter((a) => a.conceptId === conceptId);
  return { tried: list.length, score: masteryScore(list), mastered: isMastered(list) };
}

export function hashPin(pin: string) {
  let h = 2166136261;
  for (const ch of `vazhi:${pin}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return String(h >>> 0);
}
export const newId = (p = 'id') => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const classCode = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
