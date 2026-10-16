// Seed class modules (PRD F22-F24). Real classes are authored by teachers in the module builder.
export interface QuizQ { q: string; options: string[]; correct: number }
export interface Lesson { title: string; text: string }
export interface Module {
  id: string; title: string; owner: string; ownerId?: string; verified: boolean;
  concepts: string[]; language: string; price: number; sponsored?: boolean; priceType?: 'free' | 'module' | 'subscription'; sponsorName?: string;
  lessons: Lesson[]; quiz: QuizQ[];
  status: 'published' | 'school' | 'draft'; source: 'seed' | 'user';
  learners: number; gain: number | null; // average mastery gain, only shown with 10+ learners
}
export const sizeMb = (m: Module) => Math.max(1, Math.round(m.lessons.reduce((n, l) => n + l.text.length, 0) / 900 + m.lessons.length * 0.8));
export const minutes = (m: Module) => Math.max(1, Math.round(m.lessons.reduce((n, l) => n + l.text.split(' ').length, 0) / 130));

export const SEED_MODULES: Module[] = [
  {
    id: 'mod_sub', title: 'Class 10 maths doubts, monthly', owner: 'Mrs. Lakshmi, Govt. Girls HSS', ownerId: 'seed_lakshmi', verified: true,
    concepts: ['concept_q_003', 'concept_q_005'], language: 'en', price: 49, priceType: 'subscription', status: 'published', source: 'seed', learners: 12, gain: 19,
    lessons: [{ title: 'Doubt clinic: factors and formula', text: 'Every month this class collects the most common doubts in factorisation and the quadratic formula. We solve three examples slowly, show the common mistake in each, and give you one practice question to try before the next class.' }],
    quiz: [{ q: 'In the quadratic formula, what do you write first before you use it?', options: ['a, b and c with their signs', 'The answer', 'The roots'], correct: 0 }],
  },
  {
    id: 'mod_fact', title: 'Factorisation made easy', owner: 'Mrs. Lakshmi, Govt. Girls HSS', verified: true,
    concepts: ['concept_q_003'], language: 'en', price: 0, priceType: 'free', status: 'published', source: 'seed', learners: 42, gain: 24,
    lessons: [
      { title: 'Find two numbers', text: 'To factorise x squared plus 7x plus 12, find two numbers that multiply to 12 and add to 7. Try the pairs of 12: 1 and 12 add to 13. 2 and 6 add to 8. 3 and 4 add to 7. So the factors are x plus 3 and x plus 4.' },
      { title: 'Check by expanding', text: 'Always multiply your factors back. x plus 3 times x plus 4 gives x squared plus 7x plus 12. If it matches, your factors are right. This one habit removes most mistakes.' },
    ],
    quiz: [
      { q: 'Which two numbers multiply to 10 and add to 7?', options: ['2 and 5', '1 and 10', '3 and 4'], correct: 0 },
      { q: 'What do you do to check your factors?', options: ['Add them', 'Multiply them back', 'Divide them'], correct: 1 },
    ],
  },
  {
    id: 'mod_farm', title: 'Quadratics with farm examples', owner: 'Mr. Karthik, Peer tutor (Class 12)', verified: true,
    concepts: ['concept_q_001', 'concept_q_008'], language: 'en', price: 0, priceType: 'free', status: 'published', source: 'seed', learners: 17, gain: 18,
    lessons: [
      { title: 'A fence and a field', text: 'A farmer has a rectangular field. The length is 3 metres more than the width. The area is 40 square metres. Call the width x. Then the length is x plus 3, and area is x times x plus 3, which equals 40. That is a quadratic equation.' },
      { title: 'Solving the field', text: 'x squared plus 3x minus 40 equals 0. Factors of minus 40 that add to 3 are 8 and minus 5. So x equals 5 or x equals minus 8. A width cannot be negative, so the width is 5 metres and the length is 8 metres.' },
    ],
    quiz: [
      { q: 'If the width is x and the length is x plus 3, what is the area?', options: ['x + 3', 'x times (x + 3)', '2x + 3'], correct: 1 },
      { q: 'Why do we reject x = -8 for a width?', options: ['It is too big', 'A width cannot be negative', 'It is not a number'], correct: 1 },
    ],
  },
  {
    id: 'mod_disc', title: 'Discriminant in five minutes', owner: 'Ms. Revathi, Teacher', verified: true,
    concepts: ['concept_q_006'], language: 'en', price: 49, priceType: 'module', status: 'published', source: 'seed', learners: 8, gain: null,
    lessons: [
      { title: 'One number tells all', text: 'The discriminant is b squared minus 4ac. If it is more than zero, there are two different real roots. If it is exactly zero, there is one repeated root. If it is less than zero, there are no real roots.' },
    ],
    quiz: [{ q: 'If D equals 0, how many different real roots are there?', options: ['None', 'One repeated root', 'Two different roots'], correct: 1 }],
  },
  {
    id: 'mod_formula', title: 'Quadratic formula without fear', owner: 'Mr. Anand, ITI instructor', verified: true,
    concepts: ['concept_q_005', 'concept_q_004'], language: 'en', price: 0, sponsored: true, sponsorName: 'Thendral Foundation (demo CSR sponsor)', priceType: 'free', status: 'published', source: 'seed', learners: 31, gain: 21,
    lessons: [
      { title: 'Write a, b, c first', text: 'Before using the formula, write down a, b and c with their signs. For 2x squared minus 4x minus 6, a is 2, b is minus 4 and c is minus 6. Most mistakes come from losing a minus sign here.' },
      { title: 'Put them in', text: 'x equals minus b plus or minus the square root of b squared minus 4ac, all over 2a. Here minus b is plus 4. The root of 16 plus 48 is 8. So x is 4 plus 8 over 4, or 4 minus 8 over 4. That gives 3 and minus 1.' },
    ],
    quiz: [
      { q: 'If b is -4, what is minus b?', options: ['-4', '4', '8'], correct: 1 },
      { q: 'What is the bottom of the quadratic formula?', options: ['2a', 'a', '2'], correct: 0 },
    ],
  },
];
