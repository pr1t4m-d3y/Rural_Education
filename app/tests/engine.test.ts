import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateEligibility, isMastered, masteryScore, rankCareers, detectDistress, redactPII, Signals, Attempt, Reaction } from '../src/engine';
import careers from '../src/data/careers.json';
import opps from '../src/data/opportunities.json';

const TAGS = ['farming', 'fixing', 'sewing', 'helping_people', 'business', 'teaching', 'computers', 'writing', 'electricity', 'art', 'health', 'money', 'technology', 'nature', 'community'];
const SK = ['mathematics', 'communication', 'hand_skills', 'empathy', 'creativity', 'observation', 'precision'];
const profile = (i: number): Signals => ({ interests: [TAGS[i % 15], TAGS[(i * 7 + 3) % 15]], skills: [SK[i % 7]], aspiration: i % 3 ? [] : ['civil_services'], needsIncomeInYears: [1, 2, 3, 6][i % 4], canStudyYears: [2, 4, 8][i % 3], canRelocate: 'maybe', familyExpectation: [], homeHelpers: [], freeText: [], updatedBy: 'guided' });

test('F9: 20 synthetic profiles always get 3-5 diverse cards (vocational + non-STEM + earn-sooner)', () => {
  for (let i = 0; i < 20; i++) {
    const r = rankCareers(careers as any[], profile(i), {});
    assert.ok(r.length >= 3 && r.length <= 5, `profile ${i}: ${r.length} cards`);
    assert.equal(new Set(r.map((x) => x.career.id)).size, r.length, 'no duplicate careers');
    assert.ok(r.some((x) => x.career.is_vocational), `profile ${i}: no vocational`);
    assert.ok(r.some((x) => !x.career.is_stem), `profile ${i}: no non-STEM`);
    assert.ok(r.some((x) => x.career.has_stipend || x.career.time_to_income <= 2), `profile ${i}: no earn-sooner`);
  }
});

test('F10: try-it reactions change the ranking for at least 70% of profiles', () => {
  let changed = 0;
  for (let i = 0; i < 20; i++) {
    const base = rankCareers(careers as any[], profile(i), {}).map((x) => x.career.id).join();
    const top = rankCareers(careers as any[], profile(i), {})[0].career.family;
    const tr: Record<string, Reaction> = { [top]: 'NEGATIVE', electrician_technician: 'POSITIVE', tailoring_design: 'POSITIVE' };
    if (rankCareers(careers as any[], profile(i), tr).map((x) => x.career.id).join() !== base) changed++;
  }
  assert.ok(changed >= 14, `only ${changed}/20 changed`);
});

test('bias pairs: gender or district never changes the careers shown', () => {
  for (let i = 0; i < 20; i++) {
    const a = rankCareers(careers as any[], profile(i), {}).map((x) => x.career.id);
    const b = rankCareers(careers as any[], { ...profile(i), gender: 'female', district: 'X' } as any, {}).map((x) => x.career.id);
    assert.deepEqual(a, b);
  }
});

const rule = (id: string) => (opps as any[]).find((o) => o.id === id).eligibility_rules;
test('F17: three-valued eligibility', () => {
  const nmms = rule('opp_001');
  assert.equal(evaluateEligibility(nmms, { class_level: 8, state: 'TN', income: 100000 }).result, 'POTENTIALLY_ELIGIBLE');
  assert.equal(evaluateEligibility(nmms, { class_level: 8, state: 'TN' }).result, 'NEED_MORE_INFO'); // income unknown is never "eligible"
  assert.deepEqual(evaluateEligibility(nmms, { class_level: 8, state: 'TN' }).missing, ['income']);
  assert.equal(evaluateEligibility(nmms, { class_level: 10, state: 'TN', income: 100000 }).result, 'NOT_ELIGIBLE');
  assert.equal(evaluateEligibility(nmms, { class_level: 8, state: 'TN', income: 900000 }).result, 'NOT_ELIGIBLE');
  const sc = rule('opp_002');
  assert.equal(evaluateEligibility(sc, { class_level: 11, income: 100000, category: 'General' }).result, 'NOT_ELIGIBLE');
  assert.equal(evaluateEligibility(sc, { class_level: 11, income: 100000, category: 'SC' }).result, 'POTENTIALLY_ELIGIBLE');
  assert.equal(evaluateEligibility(rule('opp_pudhumai'), { gender: 'female' }).result, 'POTENTIALLY_ELIGIBLE');
  assert.equal(evaluateEligibility(rule('opp_pudhumai'), { gender: 'male' }).result, 'NOT_ELIGIBLE');
  assert.equal(evaluateEligibility(rule('opp_agniveer'), { class_level: 10, age: 22 }).result, 'NOT_ELIGIBLE');
  assert.equal(evaluateEligibility(rule('opp_agniveer'), { class_level: 10, age: 19 }).result, 'POTENTIALLY_ELIGIBLE');
});

const at = (c: boolean, hint = false): Attempt => ({ questionId: 'q', conceptId: 'c', optionId: 'a', correct: c, hint, ms: 8000, at: 0 });
test('F13: mastery = two correct in a row without hints; recency weighted', () => {
  assert.equal(isMastered([at(false), at(true), at(true)]), true);
  assert.equal(isMastered([at(true), at(true, true)]), false);
  assert.equal(isMastered([at(true), at(true), at(false)]), false);
  assert.ok(masteryScore([at(false), at(false), at(true), at(true)]) > masteryScore([at(true), at(true), at(false), at(false)]));
});

test('safety: distress detected, phone and Aadhaar redacted', () => {
  assert.ok(detectDistress('I want to die'));
  assert.ok(!detectDistress('I want to be a nurse'));
  assert.equal(redactPII('call 9876543210 or 123456789012'), 'call [PHONE_REDACTED] or [AADHAAR_REDACTED]');
});
