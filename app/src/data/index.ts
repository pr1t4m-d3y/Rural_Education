import careersJson from './careers.json';
import lessonsJson from './lessons.json';
import questionsJson from './questions.json';
import pathwaysJson from './pathways.json';
import tryitJson from './tryit.json';
import oppsJson from './opportunities.json';
import examsJson from './exams.json';
import conceptsJson from './concepts.json';
import listingsJson from './listings.json';
import mentorsJson from './mentors.json';
import partnersJson from './partners.json';

export const careers = careersJson as any[];
export const lessons = lessonsJson as any[];
export const questions = questionsJson as any[];
export const pathways = pathwaysJson as any[];
export const tryits = tryitJson as any[];
export const opportunities = oppsJson as any[];
export const exams = examsJson as any[];
export const concepts = conceptsJson as any[];
export const listings = listingsJson as any[];
export const mentors = mentorsJson as any[];
export const partners = partnersJson as any[];

export const careerById = (id: string) => careers.find((c) => c.id === id);
export const conceptById = (id: string) => concepts.find((c) => c.id === id);
export const lessonFor = (conceptId: string) => lessons.find((l) => l.concept_id === conceptId);
export const questionsFor = (conceptId: string) => questions.filter((q) => q.concept_id === conceptId);

export const FAMILY_ICON: Record<string, string> = {
  agri_tech: 'leaf',
  tailoring_design: 'cut',
  electrician_technician: 'flash',
  healthcare_support: 'medkit',
  retail_business: 'storefront',
  teaching_communication: 'school',
  software_tech: 'laptop',
  civil_services: 'ribbon',
  beautician_wellness: 'sparkles',
  media_journalism: 'mic',
};
export const FAMILY_ICON2: Record<string, string> = {
  solar_technician: 'sunny', auto_mechanic: 'car-sport', mobile_repair: 'phone-portrait', welder: 'flame', dairy_entrepreneur: 'paw', defence_police: 'shield',
  bank_mitra: 'card', pharmacy: 'medical', lab_technician: 'flask', cook_hospitality: 'restaurant', ecommerce_seller: 'cart', graphic_designer: 'color-palette',
  early_childhood: 'happy', artisan: 'hammer', civil_supervisor: 'business', nursing: 'heart', ev_technician: 'battery-charging', drone_pilot: 'airplane', data_support: 'headset', accounts_assistant: 'calculator',
};
Object.assign(FAMILY_ICON, FAMILY_ICON2);
export const OPP_ICON: Record<string, string> = {
  scholarship: 'ribbon',
  apprenticeship: 'construct',
  scheme: 'business',
};
export const DOC_LABEL = (k: string) =>
  k.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()).replace('Aadhaar', 'Aadhaar card');
