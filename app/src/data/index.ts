import careersJson from './careers.json';
import lessonsJson from './lessons.json';
import questionsJson from './questions.json';
import pathwaysJson from './pathways.json';
import tryitJson from './tryit.json';
import oppsJson from './opportunities.json';
import examsJson from './exams.json';
import conceptsJson from './concepts.json';

export const careers = careersJson as any[];
export const lessons = lessonsJson as any[];
export const questions = questionsJson as any[];
export const pathways = pathwaysJson as any[];
export const tryits = tryitJson as any[];
export const opportunities = oppsJson as any[];
export const exams = examsJson as any[];
export const concepts = conceptsJson as any[];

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
export const OPP_ICON: Record<string, string> = {
  scholarship: 'ribbon',
  apprenticeship: 'construct',
  scheme: 'business',
};
export const DOC_LABEL = (k: string) =>
  k.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()).replace('Aadhaar', 'Aadhaar card');
