// Core Engines — Career Matching, Eligibility, Mastery Computation
// Runs entirely offline from SQLite content

// ─── Career Matching ──────────────────────────────────────────────────────────

export interface CareerScore {
  career: any;
  score: number;
}

const WEIGHTS = { interest: 0.35, tryit: 0.20, skill: 0.15, constraints: 0.20, aspiration: 0.10 };

export function scoreCareer(career: any, profile: any, tryitSignals: any[]): number {
  const interestSet = new Set(profile.interests || []);
  const careerTags = new Set(career.tags || []);
  const interestScore = [...interestSet].filter(t => careerTags.has(t)).length / Math.max(careerTags.size, 1);

  const reactions: Record<string, string> = {};
  for (const s of tryitSignals) reactions[s.career_family] = s.reaction;
  const reactionMap: Record<string, number> = { POSITIVE: 1.0, NEUTRAL: 0.5, NEGATIVE: 0.0 };
  const tryitScore = reactionMap[reactions[career.family] ?? ''] ?? 0.5;

  const claimedSkills = new Set((profile.skills_claimed || []).map((s: any) => s.tag || s));
  const neededSkills = new Set(career.skills_needed || []);
  const skillScore = [...claimedSkills].filter(s => neededSkills.has(s)).length / Math.max(neededSkills.size, 1);

  const needsIncome = profile.constraints?.needs_income_in_years ?? 5;
  const tti = career.time_to_income ?? 3;
  const constraintScore = Math.min(1.0, Math.max(0.0, 0.5 + (needsIncome - tti) * 0.1));

  const aspirationSet = new Set(profile.aspiration_tags || []);
  const aspirationScore = aspirationSet.has(career.family) ? 1.0 : 0.3;

  return (
    WEIGHTS.interest * interestScore +
    WEIGHTS.tryit * tryitScore +
    WEIGHTS.skill * skillScore +
    WEIGHTS.constraints * constraintScore +
    WEIGHTS.aspiration * aspirationScore
  );
}

export function applyDiversityReranking(scored: CareerScore[]): CareerScore[] {
  if (!scored.length) return [];
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const selected: CareerScore[] = [];
  const usedIds = new Set<string>();

  const pickBest = (condition: (c: any) => boolean): CareerScore | undefined =>
    sorted.find(s => !usedIds.has(s.career.id) && condition(s.career));

  const addPick = (pick?: CareerScore) => {
    if (pick && !usedIds.has(pick.career.id)) {
      selected.push(pick);
      usedIds.add(pick.career.id);
    }
  };

  addPick(sorted[0]);
  addPick(pickBest(c => c.is_vocational));
  addPick(pickBest(c => !c.is_stem));
  addPick(pickBest(c => c.has_stipend || c.time_to_income <= 2));
  addPick(pickBest(c => c.is_stretch));

  for (const s of sorted) {
    if (selected.length >= 5) break;
    if (!usedIds.has(s.career.id)) addPick(s);
  }
  return selected.slice(0, 5);
}

// ─── Eligibility Engine ───────────────────────────────────────────────────────

export type EligibilityResult = 'POTENTIALLY_ELIGIBLE' | 'NOT_ELIGIBLE' | 'NEED_MORE_INFO';

export function evaluateEligibility(
  rules: Record<string, any>,
  attrs: Record<string, any>
): { result: EligibilityResult; missingFields: string[] } {
  const notEligible: string[] = [];
  const missing: string[] = [];

  const check = (ruleKey: string, attrKey: string, comparator: (v: any, r: any) => boolean) => {
    const rule = rules[ruleKey];
    if (rule == null) return;
    const val = attrs[attrKey];
    if (val == null || val === '') { missing.push(attrKey); return; }
    if (!comparator(val, rule)) notEligible.push(ruleKey);
  };

  check('min_class', 'class_level', (v, r) => v >= r);
  check('max_class', 'class_level', (v, r) => v <= r);
  check('states', 'state', (v, r) => r.includes(v));
  check('max_income_inr', 'family_income_inr', (v, r) => v <= r);
  check('categories', 'social_category', (v, r) => r.includes(v));
  check('min_marks_pct', 'marks_pct', (v, r) => v >= r);
  check('min_age', 'age', (v, r) => v >= r);

  const genderReq = rules['gender_required'];
  if (genderReq && genderReq !== 'any') {
    const g = attrs['gender'];
    if (g == null) missing.push('gender');
    else if (g !== genderReq) notEligible.push('gender');
  }

  if (notEligible.length) return { result: 'NOT_ELIGIBLE', missingFields: [] };
  if (missing.length) return { result: 'NEED_MORE_INFO', missingFields: missing };
  return { result: 'POTENTIALLY_ELIGIBLE', missingFields: [] };
}

// ─── Mastery Computation ──────────────────────────────────────────────────────

export function computeMasteryScore(attempts: { is_correct: boolean; hint_used: boolean }[]): number {
  if (!attempts.length) return 0;
  let score = 0, totalWeight = 0;
  const n = attempts.length;
  attempts.forEach((a, i) => {
    const weight = Math.exp(0.3 * (i - n + 1));
    const correct = a.is_correct ? (a.hint_used ? 0.75 : 1.0) : 0.0;
    score += weight * correct;
    totalWeight += weight;
  });
  return Math.round((score / totalWeight) * 100 * 10) / 10;
}

export function checkMastered(attempts: { is_correct: boolean; hint_used: boolean }[]): boolean {
  const recent = attempts.slice(-2);
  return recent.length === 2 && recent.every(a => a.is_correct && !a.hint_used);
}

// ─── Distress Detection (client-side) ────────────────────────────────────────

const DISTRESS_WORDS = [
  'suicide', 'kill myself', 'want to die', 'hurt myself', 'abuse',
  'beat me', 'hit me', 'scared', 'hungry', 'starving'
];

export const HELPLINES = [
  { name: 'Childline', number: '1098', available: '24/7' },
  { name: 'Tele-MANAS', number: '14416', available: '24/7' },
  { name: 'iCall', number: '9152987821', available: 'Mon-Sat 8am-10pm' },
];

export function detectDistress(text: string): boolean {
  const lower = text.toLowerCase();
  return DISTRESS_WORDS.some(w => lower.includes(w));
}
