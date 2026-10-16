// Free conversation (PRD F8 free mode). Online: the hub's open model extracts the profile. Offline: the same schema from simple rules.
import { hubPost } from './hub';
import { detectDistress, HELPLINES, Signals, redactPII } from './engine';

export interface Turn { who: 'v' | 's'; text: string }
export interface ConvProfile { interests: string[]; skills: string[]; goals: string[]; needs_income_in_years: number | null; can_study_years: number | null; family_expectation: string[] }
export const emptyProfile = (): ConvProfile => ({ interests: [], skills: [], goals: [], needs_income_in_years: null, can_study_years: null, family_expectation: [] });
const INT: Record<string, string> = { farming: 'farming nature outdoors agri', fixing: 'fixing electricity machines tools technical', sewing: 'sewing fashion design art', helping: 'helping_people care health community', business: 'business money entrepreneurship', teaching: 'teaching talking language', computers: 'computers technology internet logic', writing: 'writing creativity' };
const KW: Record<string, string> = { farm: 'farming', crop: 'farming', cow: 'farming', dairy: 'farming', fix: 'fixing', repair: 'fixing', electric: 'fixing', machine: 'fixing', mobile: 'fixing', stitch: 'sewing', tailor: 'sewing', cloth: 'sewing', draw: 'sewing', help: 'helping', nurse: 'helping', doctor: 'helping', care: 'helping', shop: 'business', sell: 'business', money: 'business', business: 'business', teach: 'teaching', talk: 'teaching', computer: 'computers', phone: 'computers', code: 'computers', internet: 'computers', write: 'writing', story: 'writing', news: 'writing' };
export function localExtract(text: string, prev: ConvProfile): ConvProfile {
  const t = text.toLowerCase(); const out = { ...prev, interests: [...prev.interests] };
  for (const [k, v] of Object.entries(KW)) if (t.includes(k)) for (const x of INT[v].split(' ')) if (!out.interests.includes(x)) out.interests.push(x);
  const m = t.match(/(\d+)\s*(year|yr)/); if (m) out.needs_income_in_years = Number(m[1]);
  if (/\b(soon|quick|immediately|right away|now)\b/.test(t)) out.needs_income_in_years = 1;
  return out;
}
export interface ConvResult { profile: ConvProfile; next: string; done: boolean; mode: string; distress?: boolean }
export async function converse(history: Turn[], profile: ConvProfile): Promise<ConvResult> {
  const last = history[history.length - 1]?.text ?? '';
  if (detectDistress(last)) return { profile, next: '', done: false, mode: 'distress', distress: true };
  try {
    const r = await hubPost<any>('/v1/ai/converse', { history: history.map((h) => ({ role: h.who === 'v' ? 'assistant' : 'user', content: redactPII(h.text) })), profile }, 25000);
    if (r.distress) return { profile, next: '', done: false, mode: 'distress', distress: true };
    return { profile: { ...emptyProfile(), ...r.profile }, next: r.next_question, done: !!r.done, mode: r.mode };
  } catch {
    const p = localExtract(last, profile);
    const next = p.needs_income_in_years == null ? 'How soon does your family need you to start earning?' : p.interests.length < 3 ? 'Which would you enjoy more: working with your hands, or working with people?' : '';
    return { profile: p, next, done: p.interests.length > 0 && p.needs_income_in_years != null, mode: 'rules (offline)' };
  }
}
export function toSignals(p: ConvProfile): Signals {
  return { interests: p.interests, skills: p.skills.flatMap((s) => (localExtract(s, emptyProfile()).interests)), aspiration: [], needsIncomeInYears: p.needs_income_in_years ?? 3, canStudyYears: p.can_study_years ?? 4, canRelocate: 'maybe', familyExpectation: p.family_expectation, homeHelpers: [], freeText: p.goals, updatedBy: 'guided' };
}
export { HELPLINES };
