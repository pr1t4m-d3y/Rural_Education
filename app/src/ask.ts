// "Ask Vazhi": grounded Q&A. Online: hub retrieval + open-weight LLM with citations. Offline: on-device BM25 over the same records.
import { careers, exams, listings, opportunities, pathways } from './data';
import { hubPost } from './hub';
import { detectDistress, redactPII, HELPLINES } from './engine';

export interface Cite { id: string; title: string; url?: string | null; kind: string; last_verified?: string | null }
export interface Answer { answer: string; citations: Cite[]; mode: string; helplines?: typeof HELPLINES; link?: string }

interface Doc { id: string; kind: string; title: string; text: string; url: string | null; verified: string | null }
const rulesText = (r: any) => [r.min_class && `Class ${r.min_class} or above`, r.max_class && `up to Class ${r.max_class}`, r.min_age && `age ${r.min_age}+`, r.max_age && `age up to ${r.max_age}`, r.max_income_inr && `family income up to Rs ${r.max_income_inr}`, r.categories?.length && `for ${r.categories.join('/')}`, r.gender_required && `for ${r.gender_required} students`].filter(Boolean).join(', ') || 'no strict rule listed';
let DOCS: Doc[] | null = null;
const build = (): Doc[] => (DOCS ??= [
  ...careers.map((c) => ({ id: c.id, kind: 'career', title: c.name.en, url: null, verified: c.last_verified ?? null, text: `${c.name.en}. ${c.work ?? ''} First income in ${c.earn_block.years_to_first_income} years. Training cost ${c.earn_block.cost_of_training}. Income ${c.earn_block.income_range}. ${c.note ?? ''}` })),
  ...opportunities.map((o) => ({ id: o.id, kind: 'opportunity', title: o.title.en, url: o.apply_url, verified: o.last_verified_at ?? null, text: `${o.title.en}. ${o.benefit ?? ''} ${o.summary ?? ''} Who can apply: ${rulesText(o.eligibility_rules)}. Documents: ${o.documents.join(', ')}.` })),
  ...exams.map((x) => ({ id: x.id, kind: 'exam', title: x.name, url: x.official_url, verified: null, text: `${x.name} by ${x.conducting_body}. Class ${x.target_class}. Exam month: ${x.exam_month}. ${x.scholarship_amount}.` })),
  ...pathways.map((p) => ({ id: p.id, kind: 'pathway', title: p.route_name, url: null, verified: null, text: `${p.route_name}. ` + p.steps.map((s: any) => `Step ${s.step}: ${s.title}. ${s.description}`).join(' ') })),
  ...listings.map((l) => ({ id: l.id, kind: 'listing', title: l.title, url: null, verified: null, text: `${l.title} ${l.type} in ${l.district}. Age ${l.min_age}+. ${l.education}. ${l.description}` })),
]);
const STOP = new Set('much get gives give tell me about many a an the of to in for is are can i my you your and or on with what how do does which who when where it be at as by from this that'.split(' '));
const SYN: Record<string, string> = { earn: 'income salary pay', stipend: 'salary pay stipend', scholarship: 'scholarship money support', loan: 'loan money bank', job: 'job work career', free: 'free fee cost', cost: 'cost fee fees' };
const tok = (t: string) => t.toLowerCase().match(/[a-z0-9]+/g)?.filter((w) => !STOP.has(w)).flatMap((w) => [w, ...(SYN[w]?.split(' ') ?? [])]) ?? [];

export function offlineAsk(question: string): Answer {
  if (detectDistress(question)) return { answer: 'You are not alone. Please talk to someone you trust now.', citations: [], mode: 'distress', helplines: HELPLINES };
  const docs = build(); const q = tok(redactPII(question)); const qs = new Set(q);
  const N = docs.length; const toks = docs.map((d) => tok(d.title + ' ' + d.title + ' ' + d.text));
  const avg = toks.reduce((a, t) => a + t.length, 0) / N;
  const df: Record<string, number> = {}; toks.forEach((t) => new Set(t).forEach((w) => (df[w] = (df[w] ?? 0) + 1)));
  const scored = docs.map((d, i) => { const tf: Record<string, number> = {}; toks[i].forEach((w) => (tf[w] = (tf[w] ?? 0) + 1));
    let s = 0; for (const w of qs) { if (!tf[w]) continue; const idf = Math.log(1 + (N - df[w] + 0.5) / (df[w] + 0.5)); s += idf * (tf[w] * 2.5) / (tf[w] + 1.5 * (0.25 + 0.75 * toks[i].length / avg)); }
    const cov = [...qs].filter((w) => tf[w]).length / Math.max(qs.size, 1); return { d, s, cov }; }).sort((a, b) => b.s - a.s);
  const top = scored[0];
  if (!top || top.s < 5 || top.cov < 0.34) return { answer: 'I cannot verify this. Please check the official website or ask your teacher.', citations: [], mode: 'refused', link: 'https://www.india.gov.in' };
  const d = top.d;
  const text = d.text.split(' Documents:')[0] + (d.text.includes('Documents:') ? ' Documents: ' + d.text.split('Documents:')[1].split('.')[0] + '.' : '') + (d.url ? ` Apply or read more: ${d.url}` : '');
  return { answer: text.trim(), citations: [{ id: d.id, title: d.title, url: d.url, kind: d.kind, last_verified: d.verified }], mode: 'offline' };
}
export async function askVazhi(question: string): Promise<Answer> {
  if (detectDistress(question)) return offlineAsk(question);
  try { return await hubPost<Answer>('/v1/ai/ask', { question: redactPII(question), language_code: 'en' }, 20000); }
  catch { return offlineAsk(question); }
}
