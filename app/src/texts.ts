// Spoken text built only from record fields (PRD: AI explains, rules decide; no invented facts).
import { pathways } from './data';
export function guardianText(c: any): string {
  const e = c.earn_block ?? {};
  const route = pathways.find((p) => p.career_id === c.id);
  const first = route?.steps?.find((s: any) => s.step > 1) ?? route?.steps?.[0];
  return [
    `${c.name.en}.`, c.work,
    `You can earn your first income in about ${e.years_to_first_income ?? c.time_to_income} year or years.`,
    e.cost_of_training ? `Training cost: ${e.cost_of_training}.` : '',
    e.stipend_available ? `A stipend is available while learning${e.stipend_schemes?.length ? `, under ${e.stipend_schemes.join(' and ')}` : ''}.` : 'There is no stipend, so plan the cost.',
    e.income_range ? `Typical income: ${e.income_range.split(' (')[0]}.` : '',
    first ? `The next step is: ${first.title}.` : '',
    c.note,
  ].filter(Boolean).join(' ');
}
