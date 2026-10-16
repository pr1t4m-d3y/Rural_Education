// Deterministic engines (PRD T0): career matching, 3-valued eligibility, mastery, safety. Pure functions, offline.
export type Reaction = 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';

/** Appendix A profile (subset used on device). */
export interface Signals {
  interests: string[];
  skills: string[];
  aspiration: string[];
  needsIncomeInYears: number;
  canStudyYears: number;
  canRelocate: 'yes' | 'no' | 'maybe';
  familyExpectation: string[];
  homeHelpers: string[];
  freeText: string[]; // careers the student named that we do not have yet
  updatedBy: 'guided' | 'edit';
}

// Weights are config, not code (PRD F9).
export const WEIGHTS = { interest: 0.35, tryit: 0.2, skill: 0.15, constraints: 0.2, aspiration: 0.1 };
const REACT: Record<Reaction, number> = { POSITIVE: 1, NEUTRAL: 0.5, NEGATIVE: 0 };
const overlap = (a: string[], b: string[]) => a.filter((x) => b.includes(x));

export function scoreCareer(c: any, s: Signals, tryit: Record<string, Reaction>): number {
  const interest = s.interests.length ? Math.min(1, overlap(s.interests, c.tags).length / Math.min(s.interests.length, 3)) : 0.3;
  const skill = s.skills.length ? Math.min(1, overlap(s.skills, c.skills_needed).length / Math.min(s.skills.length, 3)) : 0.3;
  const t = tryit[c.family] ? REACT[tryit[c.family]] : 0.5;
  let constraints = Math.min(1, Math.max(0, 0.5 + (s.needsIncomeInYears - c.time_to_income) * 0.15));
  if (s.canStudyYears < c.time_to_income) constraints = Math.min(constraints, 0.3);
  const asp = s.aspiration.includes(c.family) ? 1 : 0.3;
  return WEIGHTS.interest * interest + WEIGHTS.tryit * t + WEIGHTS.skill * skill + WEIGHTS.constraints * constraints + WEIGHTS.aspiration * asp;
}

export interface Scored { career: any; score: number; why: string; reasons: string[] }

const nice = (t: string) => t.replace(/_/g, ' ');
export function reasonsFor(c: any, s: Signals, tryit: Record<string, Reaction>): string[] {
  const r: string[] = [];
  const ints = overlap(s.interests, c.tags);
  if (ints.length) r.push(`You like ${nice(ints[0])}`);
  const sk = overlap(s.skills, c.skills_needed);
  if (sk.length) r.push(`You are good at ${nice(sk[0])}`);
  if (tryit[c.family] === 'POSITIVE') r.push('You enjoyed trying it');
  if (s.aspiration.includes(c.family)) r.push('Your family hopes for this');
  if (s.needsIncomeInYears >= c.time_to_income) r.push(`You can earn in about ${c.time_to_income} year(s)`);
  return r.slice(0, 3);
}

export function rankCareers(all: any[], s: Signals, tryit: Record<string, Reaction>): Scored[] {
  const sorted = all
    .map((career) => ({ career, score: scoreCareer(career, s, tryit), why: '', reasons: reasonsFor(career, s, tryit) }))
    .sort((a, b) => b.score - a.score);
  const picked: Scored[] = [];
  const has = (x: Scored) => picked.some((p) => p.career.id === x.career.id);
  const take = (pred: (c: any) => boolean, why: string) => {
    const hit = sorted.find((x) => !has(x) && pred(x.career));
    if (hit) picked.push({ ...hit, why });
  };
  // Diversity slots (PRD F9): best overall, vocational, non-STEM, earn-sooner, stretch.
  take(() => true, 'Best overall match');
  take((c) => c.is_vocational, 'Skill-based, quick to start');
  take((c) => !c.is_stem, 'Beyond science and maths');
  take((c) => c.has_stipend || c.time_to_income <= 2, 'Earn sooner');
  take((c) => c.is_stretch || c.time_to_income >= 4, 'A bigger goal to grow into');
  for (const x of sorted) if (picked.length < 5 && !has(x)) picked.push({ ...x, why: 'Also worth exploring' });
  return picked.slice(0, 5);
}

/** Interest / readiness / support-needed are kept separate and never merged (PRD F8). */
export function threeSignals(s: Signals, attempts: Attempt[]) {
  const mastered = new Set(attempts.filter((a) => a.correct).map((a) => a.conceptId)).size;
  return {
    interest: s.interests.slice(0, 5),
    readiness: { canStudyYears: s.canStudyYears, conceptsPracticed: new Set(attempts.map((a) => a.conceptId)).size, conceptsWithCorrect: mastered },
    support: [s.needsIncomeInYears <= 1 ? 'needs to earn soon' : '', s.canRelocate === 'no' ? 'cannot move away' : ''].filter(Boolean),
  };
}

export type Elig = 'POTENTIALLY_ELIGIBLE' | 'NOT_ELIGIBLE' | 'NEED_MORE_INFO';
export interface Attrs { class_level?: number; state?: string; income?: number; category?: string; gender?: string; marks?: number; age?: number }

export function evaluateEligibility(rules: Record<string, any>, a: Attrs): { result: Elig; missing: string[]; failed: string[] } {
  const failed: string[] = [];
  const missing: string[] = [];
  const chk = (rule: any, val: any, name: string, ok: (v: any, r: any) => boolean, label: string) => {
    if (rule == null) return;
    if (val == null || val === '') return void missing.push(name);
    if (!ok(val, rule)) failed.push(label);
  };
  chk(rules.min_class, a.class_level, 'class', (v, r) => v >= r, `Class ${rules.min_class} or above`);
  chk(rules.max_class, a.class_level, 'class', (v, r) => v <= r, `Class ${rules.max_class} or below`);
  if (rules.states?.length) chk(rules.states, a.state, 'state', (v, r) => r.includes(v), 'Only for some states');
  chk(rules.max_income_inr, a.income, 'income', (v, r) => v <= r, `Family income up to ₹${Number(rules.max_income_inr).toLocaleString('en-IN')}`);
  if (rules.categories?.length) chk(rules.categories, a.category, 'category', (v, r) => r.includes(v), `For ${rules.categories.join('/')} students`);
  chk(rules.min_marks_pct, a.marks, 'marks', (v, r) => v >= r, `At least ${rules.min_marks_pct}% marks`);
  chk(rules.min_age, a.age, 'age', (v, r) => v >= r, `Age ${rules.min_age} or above`);
  chk(rules.max_age, a.age, 'age', (v, r) => v <= r, `Age ${rules.max_age} or below`);
  if (rules.gender_required && rules.gender_required !== 'any') chk(rules.gender_required, a.gender, 'gender', (v, r) => v === r, 'Gender requirement');
  const uniq = Array.from(new Set(missing));
  if (failed.length) return { result: 'NOT_ELIGIBLE', missing: [], failed };
  if (uniq.length) return { result: 'NEED_MORE_INFO', missing: uniq, failed: [] };
  return { result: 'POTENTIALLY_ELIGIBLE', missing: [], failed: [] };
}

export interface Attempt { questionId: string; conceptId: string; optionId: string; tag?: string; correct: boolean; hint: boolean; ms: number; at: number }

/** Recency-weighted mastery 0-100 from an append-only attempt log (oldest first). */
export function masteryScore(list: Attempt[]): number {
  if (!list.length) return 0;
  let s = 0, w = 0;
  list.forEach((a, i) => {
    const wt = Math.exp(0.3 * (i - list.length + 1));
    s += wt * (a.correct ? (a.hint ? 0.75 : 1) : 0);
    w += wt;
  });
  return Math.round((s / w) * 100);
}
/** Mastered = the last two attempts on the concept are correct without a hint. */
export const isMastered = (list: Attempt[]) => list.length >= 2 && list.slice(-2).every((a) => a.correct && !a.hint);

const DISTRESS = ['suicide', 'kill myself', 'want to die', 'hurt myself', 'abuse', 'beat me', 'hit me', 'starving', 'hungry', 'no food', 'die', 'scared of home'];
export const detectDistress = (t: string) => DISTRESS.some((w) => t.toLowerCase().includes(w));
export const redactPII = (t: string) => t.replace(/\b\d{12}\b/g, '[AADHAAR_REDACTED]').replace(/\b[6-9]\d{9}\b/g, '[PHONE_REDACTED]');
export const hasBadContent = (t: string) => /\b(\d{10}|\d{12})\b|https?:\/\/|@\w{3,}|\b(damn|stupid idiot)\b/i.test(t);
export const HELPLINES = [
  { name: 'Childline', number: '1098' },
  { name: 'Tele-MANAS', number: '14416' },
];
