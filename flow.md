# Data flows (`flow.md`)

How the main flows work in the code. File names are real; open them to follow along.

## Learning loop (`app/src/screens/Learn.tsx`, `engine.ts`)
Student picks an option → the attempt is saved at once (append-only, with option id, misconception tag and time taken) → feedback shows from the option itself (its own tag, text and worked example) in under half a second → mastery is recomputed from the attempt log (recency-weighted; mastered after two correct answers in a row without help). Three very fast answers trigger a calm "take your time" nudge. After three misses an alternative explanation appears, and "Stuck?" offers explain, ask teacher, find a class, ask AI.

## Matching (`engine.ts`, `Discover.tsx`)
Guided talk (7 prompts) or free conversation → `Signals` profile → `rankCareers()` scores every career (interest 0.35, try-it 0.20, skill 0.15, constraints 0.20, aspiration 0.10) → diversity slots force a best match, a vocational, a non-STEM, an earn-sooner and a stretch path → each card shows reasons and an honest note. Gender and district are never inputs (tested).

## Eligibility (`engine.ts`, `Jobs.tsx`)
Each condition is yes, no or unknown. Any "no" gives not eligible. No "no" but some unknown gives "need more info" and lists the missing fields. Only all "yes" gives "may be eligible". Income and category are asked only on tap and kept in the phone's secure store.

## Voice out (`voice.ts`, `packs.ts`)
English text stays on screen. `speak()` uses the pack cache, bundled Tamil lines, or an online translation (4 s timeout, then cached), then the device voice. If the voice or translation is missing, English plays and a message says why. "Download pack" pre-translates everything so audio works offline.

## Connected flows (app and hub)

### Sync (`sync.ts` ↔ `POST /v1/sync`)
Outbox ops (stable ids) → hub applies each once. A minor without recorded consent sends only an anonymous id: no name, no ops. The hub replies with `consent`, recommendations, doubt answers and `server_time`. A clock more than a day off shows a warning and deadlines use server time.

### Consent loop
Student joins a class (`CLASS_JOIN`) → teacher taps "Guardian form received" (`CONSENT_ATTEST`) → the hub marks consent → the student's next sync gets `consent: verified`, uploads, and appears in the teacher heatmap (app and portal).

### Grounded AI (`ask.ts` ↔ `POST /v1/ai/ask`)
BM25 retrieval over careers, schemes, exams, routes, lessons, listings. Below threshold: "I cannot verify this" plus an official link. Otherwise an open model (MLX, or any OpenAI-compatible endpoint) writes 2 to 3 sentences with record ids; the hub rejects answers that cite unknown ids or repeat themselves and falls back to the record text. Offline: the same retrieval on the phone.

### Voice
`startListening()` → AAC 16 kHz → `POST /v1/voice/stt` (Whisper) → `match()` against option labels in the student's language. Below 0.85: "Did you mean …?". Free conversation sends the transcript to `/v1/ai/converse`.

### Payments (test mode)
Guardian approves → `POST /v1/payments/intents` with key `pay-<student>-<module>[-<month>]`. Offline: a `PAYMENT` op with the same key. A replay never double-enrols. Teacher earnings = amount − 15%, paid after 7 days.

### Partner listings
Partner registers → admin approves → partner posts a listing (age rules enforced) → admin approves → `GET /v1/listings?age=` → the app caches it. Interest is a count; names never reach the partner.
