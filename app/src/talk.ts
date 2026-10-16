// Guided conversation (PRD F8): 7 prompts, icons + audio, deterministic and offline.
export interface Opt { label: string; icon: string; vals: string[] }
export interface Prompt { key: 'interests' | 'skills' | 'helpers' | 'around' | 'study' | 'income' | 'aspiration'; q: string; hint: string; multi: boolean; opts: Opt[] }
export const PROMPTS: Prompt[] = [
  { key: 'interests', q: 'What do you enjoy doing?', hint: 'Pick up to 3', multi: true, opts: [
    { label: 'Farming & nature', icon: 'leaf', vals: ['farming', 'nature', 'outdoors', 'agri'] },
    { label: 'Fixing machines', icon: 'build', vals: ['fixing', 'electricity', 'machines', 'tools', 'technical'] },
    { label: 'Stitching & fashion', icon: 'cut', vals: ['sewing', 'fashion', 'design', 'art'] },
    { label: 'Helping people', icon: 'heart', vals: ['helping_people', 'care', 'health', 'community'] },
    { label: 'Business & money', icon: 'cash', vals: ['business', 'money', 'entrepreneurship'] },
    { label: 'Teaching & talking', icon: 'chatbubbles', vals: ['teaching', 'talking', 'language'] },
    { label: 'Computers', icon: 'laptop', vals: ['computers', 'technology', 'internet', 'logic'] },
    { label: 'Writing & media', icon: 'create', vals: ['writing', 'creativity'] },
  ] },
  { key: 'skills', q: 'What are you good at?', hint: 'Pick up to 3', multi: true, opts: [
    { label: 'Maths', icon: 'calculator', vals: ['mathematics', 'basic_math', 'numeracy', 'logical_thinking'] },
    { label: 'Talking to people', icon: 'people', vals: ['communication', 'negotiation', 'storytelling'] },
    { label: 'Working with hands', icon: 'hand-left', vals: ['hand_skills', 'precision', 'physical_stamina', 'observation'] },
    { label: 'Caring & patience', icon: 'happy', vals: ['empathy', 'patience', 'hygiene'] },
    { label: 'Creative ideas', icon: 'color-palette', vals: ['creativity', 'attention_to_detail'] },
  ] },
  { key: 'helpers', q: 'Who helps you at home with studies or work?', hint: 'Pick all that apply', multi: true, opts: [
    { label: 'Mother or father', icon: 'home', vals: ['parent'] },
    { label: 'Brother or sister', icon: 'people-circle', vals: ['sibling'] },
    { label: 'A teacher', icon: 'school', vals: ['teacher'] },
    { label: 'Nobody', icon: 'person', vals: ['none'] },
  ] },
  { key: 'around', q: 'What work do you see around you?', hint: 'Pick up to 3', multi: true, opts: [
    { label: 'Farm work', icon: 'leaf', vals: ['farming', 'agri'] },
    { label: 'Shops and trade', icon: 'storefront', vals: ['business', 'money'] },
    { label: 'Tailors and workshops', icon: 'construct', vals: ['sewing', 'fixing', 'tools'] },
    { label: 'Clinics and schools', icon: 'medkit', vals: ['health', 'care', 'teaching'] },
    { label: 'Government offices', icon: 'business', vals: ['public_service', 'stability'] },
  ] },
  { key: 'study', q: 'How far can you study or travel?', hint: 'Pick one', multi: false, opts: [
    { label: 'Stay near home, finish school', icon: 'home', vals: ['2', 'no'] },
    { label: 'A few years, nearby town', icon: 'bus', vals: ['4', 'maybe'] },
    { label: 'As long as needed, anywhere', icon: 'airplane', vals: ['8', 'yes'] },
  ] },
  { key: 'income', q: 'When does your family need you to start earning?', hint: 'Pick one', multi: false, opts: [
    { label: 'As soon as possible', icon: 'flash', vals: ['1'] },
    { label: 'In 2 to 3 years', icon: 'time', vals: ['3'] },
    { label: 'I can study 4+ years', icon: 'school', vals: ['6'] },
  ] },
  { key: 'aspiration', q: 'What does your family hope for you?', hint: 'Pick one', multi: false, opts: [
    { label: 'A government job', icon: 'ribbon', vals: ['civil_services'] },
    { label: 'My own business', icon: 'storefront', vals: ['retail_business'] },
    { label: 'Work in agriculture', icon: 'leaf', vals: ['agri_tech'] },
    { label: 'Healthcare', icon: 'medkit', vals: ['healthcare_support'] },
    { label: 'Become a teacher', icon: 'school', vals: ['teaching_communication'] },
    { label: 'Not sure yet', icon: 'help', vals: [] },
  ] },
];
