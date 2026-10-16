import * as Speech from 'expo-speech';
import { useStore } from './store';
import { careers, opportunities, concepts } from './data';

export interface Lang { code: string; native: string; english: string; tts: string; gt: string; greeting: string }
export const LANGS: Lang[] = [
  { code: 'en', native: 'English', english: 'English', tts: 'en-IN', gt: 'en', greeting: 'Hello. Choose this to hear in English.' },
  { code: 'ta', native: 'தமிழ்', english: 'Tamil', tts: 'ta-IN', gt: 'ta', greeting: 'வணக்கம். தமிழில் கேட்க இதைத் தொடுங்கள்.' },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi', tts: 'hi-IN', gt: 'hi', greeting: 'नमस्ते। हिंदी में सुनने के लिए इसे चुनें।' },
  { code: 'te', native: 'తెలుగు', english: 'Telugu', tts: 'te-IN', gt: 'te', greeting: 'నమస్కారం. తెలుగులో వినడానికి దీన్ని ఎంచుకోండి.' },
  { code: 'kn', native: 'ಕನ್ನಡ', english: 'Kannada', tts: 'kn-IN', gt: 'kn', greeting: 'ನಮಸ್ಕಾರ. ಕನ್ನಡದಲ್ಲಿ ಕೇಳಲು ಇದನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.' },
  { code: 'ml', native: 'മലയാളം', english: 'Malayalam', tts: 'ml-IN', gt: 'ml', greeting: 'നമസ്കാരം. മലയാളത്തിൽ കേൾക്കാൻ ഇത് തിരഞ്ഞെടുക്കുക.' },
  { code: 'bn', native: 'বাংলা', english: 'Bengali', tts: 'bn-IN', gt: 'bn', greeting: 'নমস্কার। বাংলায় শুনতে এটি বেছে নিন।' },
  { code: 'mr', native: 'मराठी', english: 'Marathi', tts: 'mr-IN', gt: 'mr', greeting: 'नमस्कार. मराठीत ऐकण्यासाठी हे निवडा.' },
];
export const langOf = (code: string) => LANGS.find((l) => l.code === code) ?? LANGS[0];

// Layer 1 (offline): Tamil lines that ship inside the content bundle.
const OFFLINE_TA: Record<string, string> = {
  'Great job!': 'மிகவும் நல்லது!',
  'Not quite. Let us look at it again.': 'சரியில்லை. மீண்டும் பார்ப்போம்.',
};
for (const c of careers) if (c.name?.ta) OFFLINE_TA[c.name.en] = c.name.ta;
for (const o of opportunities) if (o.title?.ta) OFFLINE_TA[o.title.en] = o.title.ta;
for (const c of concepts) if (c.name_ta) OFFLINE_TA[c.name_en] = c.name_ta;

// Pronunciation dictionary (PRD F5): acronyms read as letters, rupee signs as words.
const PRON: [RegExp, string][] = [
  [/\bITI\b/g, 'I T I'], [/\bNAPS\b/g, 'N A P S'], [/\bNMMSS?\b/g, 'N M M S'], [/\bPMKVY\b/g, 'P M K V Y'], [/\bUDISE\b/g, 'You-dice'],
  [/\bSC\/ST\b/g, 'S C and S T'], [/\bOBC\b/g, 'O B C'], [/\bTNPSC\b/g, 'T N P S C'], [/\bSSC\b/g, 'S S C'], [/\bNTSE\b/g, 'N T S E'],
  [/₹\s?(\d[\d,]*)/g, '$1 rupees'], [/x²/g, 'x squared'], [/²/g, ' squared'], [/√/g, 'square root of '],
];
export const pron = (t: string) => PRON.reduce((s, [r, v]) => s.replace(r, v), t);

const inflight = new Map<string, Promise<string | null>>();
// Layer 2 (online, then cached on the phone). Swap for the Bhashini/Sarvam voice proxy when the backend is deployed.
async function fetchTranslation(text: string, gt: string, ms = 4000): Promise<string | null> {
  const key = `${gt}|${text}`;
  if (inflight.has(key)) return inflight.get(key)!;
  const p = (async () => {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), ms); // 4-second timeout, then fall through (PRD F5)
      const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${gt}&dt=t&q=${encodeURIComponent(pron(text))}`, { signal: ctl.signal });
      clearTimeout(t);
      const j = await r.json();
      return (j[0] as any[]).map((x) => x[0]).join('') || null;
    } catch { return null; } finally { inflight.delete(key); }
  })();
  inflight.set(key, p);
  return p;
}

export async function translate(text: string, lang: Lang, online = true): Promise<string | null> {
  if (lang.code === 'en') return text;
  const s = useStore.getState();
  const cached = s.tcache[`${lang.code}|${text}`];
  if (cached) return cached;
  if (lang.code === 'ta' && OFFLINE_TA[text]) return OFFLINE_TA[text];
  if (!online) return null;
  const out = await fetchTranslation(text, lang.gt);
  if (out) s.cacheTranslations({ [`${lang.code}|${text}`]: out });
  return out;
}

let playing = 0;
const listeners = new Set<(id: string | null) => void>();
const emit = (id: string | null) => listeners.forEach((f) => f(id));
export function onSpeaking(f: (id: string | null) => void) { listeners.add(f); return () => void listeners.delete(f); }
export function stopSpeech() { playing++; Speech.stop(); emit(null); }

/** Speak the language's own greeting so a student who cannot read the list can choose by ear. Works offline. */
export function speakGreeting(l: Lang) {
  const me = ++playing;
  Speech.stop();
  emit(`greet-${l.code}`);
  const done = () => { if (me === playing) emit(null); };
  Speech.speak(l.greeting, { language: l.tts, rate: 0.9, onDone: done, onStopped: done, onError: () => { Speech.speak(l.greeting, { rate: 0.9, onDone: done, onError: done }); } });
}

/** Speak English source text in the student's chosen language. Screen text never changes. */
export async function speak(text: string, id: string = text.slice(0, 24)) {
  const { lang, say, privateMode } = useStore.getState();
  const L = langOf(lang);
  const me = ++playing;
  Speech.stop();
  emit(id);
  let line = pron(text);
  let tts = 'en-IN';
  if (L.code !== 'en') {
    const tr = await translate(text, L);
    if (me !== playing) return;
    if (tr) { line = tr; tts = L.tts; } else say(`Connect once to hear this in ${L.english}. Playing English.`);
  }
  if (me !== playing) return;
  const done = () => { if (me === playing) emit(null); };
  Speech.speak(line, {
    language: tts, rate: 0.92, volume: privateMode ? 0.3 : 1,
    onDone: done, onStopped: done,
    onError: () => {
      // Voice for this language is missing on the phone: fall back to English audio (PRD F5 layer 3 -> 4).
      if (tts !== 'en-IN' && me === playing) {
        say(`${L.english} voice is not installed on this phone. Playing English.`);
        Speech.speak(pron(text), { language: 'en-IN', rate: 0.92, volume: privateMode ? 0.3 : 1, onDone: done, onStopped: done, onError: done });
      } else done();
    },
  });
}
