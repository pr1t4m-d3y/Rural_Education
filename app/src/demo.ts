// Sample class for demos: 8 clearly-labelled sample students with realistic learning patterns.
// Gives teachers (and judges) a populated heatmap on the phone and on the web dashboard. Real students replace them.
import { questions } from './data';
import { hubPost } from './hub';
import { Attempt } from './engine';
import { Profile, PData, newId, useStore } from './store';

const DAY = 86400000;
const qOf = (concept: string) => questions.filter((q) => q.concept_id === concept);
function att(cid: string, qi: number, ok: boolean, daysAgo: number, wrongIx = 0, ms = 9000): Attempt {
  const q = qOf(cid)[qi % qOf(cid).length];
  const o = ok ? q.options.find((x: any) => x.is_correct) : q.options.filter((x: any) => !x.is_correct)[wrongIx % 3];
  return { questionId: q.id, conceptId: cid, optionId: o.id, tag: o.misconception_id, correct: ok, hint: false, ms, at: Date.now() - daysAgo * DAY };
}
const C = (n: number) => `concept_q_00${n}`;
const strong = (n: number, d: number): Attempt[] => [att(C(n), 0, true, d), att(C(n), 1, true, d - 0.1)];

const STUDENTS: { name: string; avatar: string; make: () => Attempt[]; tryit?: PData['tryit'] }[] = [
  { name: 'Meena', avatar: '🦚', make: () => [1, 2, 3, 4, 5].flatMap((n) => strong(n, 9 - n)), tryit: { tailoring_design: { reaction: 'POSITIVE', score: 100 } } },
  { name: 'Karthik', avatar: '🐅', make: () => [...strong(1, 8), ...strong(2, 7), att(C(3), 0, false, 5, 0), att(C(3), 1, false, 5, 1), att(C(3), 0, false, 3, 2), att(C(3), 1, false, 2, 0)] },
  { name: 'Selvi', avatar: '🦌', make: () => [...strong(1, 19), ...strong(2, 18), att(C(5), 0, false, 17, 0), att(C(5), 1, false, 16, 1), att(C(5), 0, true, 8), att(C(5), 1, true, 7), att(C(5), 0, true, 2), att(C(5), 1, true, 1)] },
  { name: 'Arun', avatar: '🐘', make: () => [...strong(1, 6), ...strong(2, 5), att(C(3), 0, true, 4), att(C(3), 1, false, 3, 1)] },
  { name: 'Divya', avatar: '🦁', make: () => [...strong(1, 26), att(C(2), 0, true, 25), att(C(2), 1, false, 24, 2)] },
  { name: 'Ravi', avatar: '🦚', make: () => [] },
  { name: 'Lakshmi', avatar: '🐅', make: () => [1, 2, 3].flatMap((n) => strong(n, 8 - n)), tryit: { electrician_technician: { reaction: 'POSITIVE', score: 100 } } },
  { name: 'Suresh', avatar: '🐘', make: () => [...strong(1, 6), att(C(6), 0, false, 3, 0, 4000), att(C(6), 1, false, 2, 1, 4500), att(C(6), 0, false, 1, 2, 3800)] },
];

export async function loadSampleClass(classId: string): Promise<number> {
  const s = useStore.getState();
  const k = s.classes.find((c) => c.id === classId); const teacher = s.profiles.find((p) => p.id === s.activeId);
  if (!k || !teacher) return 0;
  const made: Profile[] = []; const batch: Record<string, PData> = {};
  STUDENTS.forEach((st, i) => {
    const id = `demo_${k.code}_${i}`;
    if (s.profiles.some((p) => p.id === id)) return;
    made.push({ id, name: `${st.name} (sample)`, avatar: st.avatar, classLevel: 10, birthYear: new Date().getFullYear() - 15, role: 'student', consent: 'verified', consentBy: teacher.id, consentAt: Date.now(), demo: true });
    const attempts = st.make();
    batch[id] = { signals: null, talk: null, tryit: st.tryit ?? {}, attempts, eligibility: {}, checklist: {}, outbox: [], hideSkills: [], enrol: {}, doubts: i === 1 ? [{ id: newId('d'), conceptId: C(3), classCode: k.code, text: 'I always pick the first pair of numbers I find. How do I check?', at: Date.now() - DAY }] : [], endorsements: [], demand: [], reminder: { on: false, hour: 18 }, viewed: [], interested: [], mentorQs: [], talkStartedAt: null, subs: [] };
  });
  useStore.setState((x) => ({
    profiles: [...x.profiles, ...made], data: { ...x.data, ...batch },
    classes: x.classes.map((c) => (c.id === k.id ? { ...c, members: Array.from(new Set([...c.members, ...made.map((m) => m.id)])), attested: { ...c.attested, ...Object.fromEntries(made.map((m) => [m.id, { at: Date.now(), by: teacher.id }])) } } : c)),
  }));
  // Push to the hub so the web dashboard shows the same class. Best effort, offline-safe.
  try {
    await hubPost('/v1/sync', { profile: { id: teacher.id, name: teacher.name, birth_year: teacher.birthYear, consent: 'verified', role: 'teacher' }, ops: [
      { op_id: `cc-${k.code}`, type: 'CLASS_CREATE', payload: { code: k.code, name: k.name, teacher_key: k.teacherKey, teacher_name: teacher.name }, created_at_local: new Date().toISOString() },
      ...made.map((m) => ({ op_id: `at-${m.id}`, type: 'CONSENT_ATTEST', payload: { code: k.code, profile_id: m.id }, created_at_local: new Date().toISOString() })) ] }, 8000);
    for (const m of made) {
      const d = batch[m.id];
      await hubPost('/v1/sync', { profile: { id: m.id, name: m.name, avatar: m.avatar, class_level: 10, birth_year: m.birthYear, consent: 'verified', role: 'student' }, ops: [
        { op_id: `j-${m.id}`, type: 'CLASS_JOIN', payload: { code: k.code }, created_at_local: new Date().toISOString() },
        ...d.attempts.map((a, i) => ({ op_id: `${m.id}-a${i}`, type: 'RECORD_ATTEMPT', payload: { question_id: a.questionId, concept_id: a.conceptId, option_id: a.optionId, tag: a.tag, is_correct: a.correct, time_taken_ms: a.ms }, created_at_local: new Date(a.at).toISOString() })),
        ...Object.entries(d.tryit).map(([f, t]) => ({ op_id: `${m.id}-t-${f}`, type: 'RECORD_TRYIT', payload: { family: f, reaction: t.reaction, performance_band: 'HIGH' }, created_at_local: new Date().toISOString() })),
        ...d.doubts.map((x) => ({ op_id: `${m.id}-d`, type: 'SUBMIT_DOUBT', payload: x, created_at_local: new Date().toISOString() })) ] }, 8000);
    }
  } catch {}
  return made.length;
}
