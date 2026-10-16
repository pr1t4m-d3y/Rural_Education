// Language packs (PRD F1/F7): pre-translate every speakable string once, keep it on the phone, then audio works offline.
import { careers, lessons, questions, tryits } from './data';
import { PROMPTS } from './talk';
import { SEED_MODULES } from './community';
import { LANGS, translate } from './voice';
import { guardianText } from './texts';
import { useStore } from './store';

export function speakables(): string[] {
  const s = new Set<string>(['Great job!', 'Not quite. Let us look at it again.']);
  PROMPTS.forEach((p) => s.add(p.q));
  lessons.forEach((l) => s.add(l.text_content));
  questions.forEach((q) => { s.add(q.stem); q.options.forEach((o: any) => { if (o.feedback) s.add(o.feedback); if (o.example) s.add(o.example); }); });
  careers.forEach((c) => { s.add(c.name.en); s.add(guardianText(c)); });
  tryits.forEach((t) => t.tasks.forEach((k: any) => s.add(k.prompt)));
  SEED_MODULES.forEach((m) => m.lessons.forEach((l) => s.add(l.text)));
  return Array.from(s);
}
export const PACK_MB = 0.4; // text + cache; real audio packs would be ~10 MB (PRD estimate)

export async function installPack(code: string, onProgress: (done: number, total: number) => void): Promise<boolean> {
  const L = LANGS.find((l) => l.code === code)!;
  const all = speakables();
  const store = useStore.getState();
  let done = 0, fail = 0;
  const queue = [...all];
  const batch: Record<string, string> = {};
  const worker = async () => {
    while (queue.length) {
      const t = queue.shift()!;
      const out = await translate(t, L, true);
      if (out) batch[`${L.code}|${t}`] = out; else fail++;
      onProgress(++done, all.length);
      if (fail > 6 && done < 10) { queue.length = 0; }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  if (fail > all.length * 0.1) return false; // keep working in English; try again later (PRD F1)
  store.cacheTranslations(batch);
  store.set({ packs: Array.from(new Set([...useStore.getState().packs, code])) });
  return true;
}
export function removePack(code: string) {
  const s = useStore.getState();
  const keep = Object.fromEntries(Object.entries(s.tcache).filter(([k]) => !k.startsWith(`${code}|`)));
  s.set({ tcache: keep, packs: s.packs.filter((p) => p !== code) });
}
