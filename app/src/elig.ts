import { C } from './theme';
import { Attrs, Elig } from './engine';
import { ageOf, useData, useProfile, useSens } from './store';

export const BADGE: Record<Elig, { t: string; bg: string; c: string; i: string }> = {
  POTENTIALLY_ELIGIBLE: { t: 'You may be eligible', bg: C.goodSoft, c: C.good, i: 'checkmark-circle' },
  NOT_ELIGIBLE: { t: 'Not eligible', bg: C.badSoft, c: C.bad, i: 'close-circle' },
  NEED_MORE_INFO: { t: 'Need a little more info', bg: C.accentSoft, c: C.accentDark, i: 'help-circle' },
};
export function useAttrs(): Attrs {
  const p = useProfile()!;
  const d = useData();
  const sens = useSens();
  return { class_level: p.classLevel || undefined, age: ageOf(p), ...d.eligibility, income: sens.income, category: sens.category };
}
export const stale = (d?: string | null) => (d ? (Date.now() - new Date(d).getTime()) / 86400000 > 90 : false);
