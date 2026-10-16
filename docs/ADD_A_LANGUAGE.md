# Add a language (about 10 minutes)

Vazhi shows every screen in English and **speaks** it in the student's language, so a new language needs no screen translation.

1. Open `app/src/voice.ts` and add one line to `LANGS`: code, native name, English name, Android TTS locale (e.g. `ml-IN`), translation code, and a one-sentence greeting in that language.
2. That is it for text-to-speech. The first time a student installs the pack (Me → I hear in → Download pack) every lesson, question, feedback and career card is translated once and kept on the phone, so audio works offline afterwards.
3. Optional, for best quality: add reviewed lines for your language to the offline table in `voice.ts` (see `OFFLINE_TA`). Native-speaker review is always recommended before a pilot.
4. Optional, for voice input: nothing to do. The hub's speech model (Whisper) already hears 90+ languages. Check accuracy with 5 speakers and add synonyms for your language if needed.

Why this design: content stays in one source of truth (English), so a fix reaches every language at once, and the data cost of a new language is a one-time pack download.
