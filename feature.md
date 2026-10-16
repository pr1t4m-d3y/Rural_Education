# Feature status (`feature.md`)

What exists in this repository today, by feature number from `PRD.md`. Kept honest: **Built** works and was exercised, **Partial** has a stand-in or demo data, **Not built** is open.

## Feature status

**Built** = works and was exercised. **Partial** = a stand-in or demo data. **Not built** = open.

| Area | Status | What exists |
|---|---|---|
| F1/F7 Language packs | Built | English UI; 8 spoken languages; per-language voice pack download (`packs.ts`) makes audio work offline; greeting spoken per language so students can choose by ear |
| F5 TTS | Built | Cached pack, bundled Tamil lines, online translation with 4 s timeout, device TTS, English fallback, pronunciation dictionary, private mode |
| F6 STT | Built | Push-to-talk (`stt.ts`) to the hub's Whisper proxy, option matching with read-back below 0.85, tap fallback. Needs the hub; weak for some Indian languages |
| F8 Guided + free conversation | Built | 7 prompts, resume, review, free conversation via open model online or rules offline, distress stop |
| F9/F10 Matching, Try-it | Built, tested | 30 careers, diversity slots, reasons, honest notes, bias test, Try-it changes ranking in at least 70% of profiles |
| F11 Pathways, F37 earn block | Built | 31 routes, numeric earn data, **money timeline** with break-even, nearby path comparison |
| F12/F16/F17/F18 Opportunities | Built, draft data | 30 schemes, 14 exams, 3-valued engine, sensitive fields in secure store, checklist with how-to, "Confirm on the official site" on unverified records |
| F13/F14/F21 Learn | Built | 16 questions, each wrong option has its own tag, feedback and example; guess nudge; Stuck? 4 tiers with hub AI and refusal |
| F22-F28 Classes and marketplace | Built (test mode payments) | Find, enrol, sponsor seats, free / pay per module / monthly subscription, guardian-approved idempotent payments, builder with pricing, earnings |
| F29-F33 Facilitator | Built | Class codes, consent attestation, heatmap, misconceptions, flags, recommendations, doubts, **group session mode**, sample class loader, same data on the web dashboard |
| F34/F35 Partners, mentors | Built with demo data | Portal registration, admin approval, OAuth, age-filtered listings, schema.org JSON-LD, in-app interest (counts only), mentors with teacher-approved questions |
| F36 Door Card | Built | Signed Open Badges, QR verify page, expiry, revoke, consent gate |
| F38 Guardian card | Built | Audio card from record fields, guardian consent notice audio |
| INF2 Sync | Built | Consent-gated, idempotent, server-time clock check, class/consent/recommendation ops. Hub: 11 tests |
| INF3 Grounded AI | Built | Retrieval first, open model second, citations, refusal, offline BM25 fallback |
| Impact | Built | Verified-next-step north star on Home and the portal, small-group suppression |
| Not built | | Voice notes for doubts, audio recording in the builder, AI module drafting, push notifications, real payments, real consent routes, AISHE, 200% font verification |
