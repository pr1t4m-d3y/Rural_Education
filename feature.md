# Feature Tracker (`feature.md`)

This document is a dynamically maintained living log of all features across the Vazhi platform (Mobile, Backend, Web, AI, Content Engine).
Status conventions: `Planned` | `Active` | `Changed` | `Deprecated`

---

## 1. Identity, Profiles & Consent

| Feature ID & Name | Status | What It Does | Connected Files & Implementation |
|---|---|---|---|
| **F1: Onboarding & Language Setup** | Active | Starts in English with audio greeting; enables selecting and downloading localized language packs (Tamil demo); supports voice-first vs text-first mode; fully offline fallback. | `app/src/screens/OnboardingScreen.tsx`, `app/src/voice/voiceService.ts`, `content/packs/tamil/manifest.json` |
| **F2: Shared-Device Profiles** | Active | Allows multiple students to share a single low-end phone with isolated progress, animal/object avatar selection, optional 4-digit PIN, auto-lock on idle, and Keystore-encrypted sensitive fields. | `app/src/storage/cryptoStorage.ts`, `app/src/screens/OnboardingScreen.tsx`, `app/src/db/database.ts` |
| **F3: Guardian Consent Engine** | Active | Manages verifiable parental consent under DPDP Act/Rules for under-18 users. Supports school-assisted consent (primary), token-based verification (open marketplace), itemized purpose scopes, and local guest mode until verified. | `api/app/routers/auth.py`, `app/src/storage/cryptoStorage.ts`, `app/src/screens/DoorCardScreen.tsx` |
| **F4: Teacher & Partner Role Accounts** | Active | Role-based access control (student, peer_tutor, teacher, mentor, org_admin, platform_admin) with school UDISE code verification and admin approval workflows. | `api/app/routers/auth.py`, `web/index.html`, `web/app.js` |

---

## 2. Voice & Multilingual Architecture

| Feature ID & Name | Status | What It Does | Connected Files & Implementation |
|---|---|---|---|
| **F5: Tiered Voice Output (TTS)** | Active | 4-layer TTS system: 1) Pre-generated Opus audio from language pack (zero-cost offline), 2) Online voice proxy (Bhashini / Sarvam) with content-hash caching, 3) On-device Android TTS, 4) Visual text-only fallback. | `app/src/voice/voiceService.ts`, `api/app/routers/voice.py`, `api/app/services/voice_proxy.py` |
| **F6: Voice Input (STT) with Fallbacks** | Active | Push-to-talk (max 20s) with VAD silence trimming, Opus compression, voice proxy transcoding, constrained synonym fuzzy-matching for guided prompts, and instant tap fallback. | `app/src/voice/voiceService.ts`, `api/app/routers/voice.py`, `content/packs/tamil/manifest.json` |
| **F7: Language Pack Architecture** | Active | Extensible data-driven language packs containing UI strings, font subsets (Noto Sans), pre-generated Opus audio, synonym tables, pronunciation dictionaries, and translated records. | `content/compiler.py`, `content/packs/tamil/manifest.json`, `app/src/state/useAppStore.ts` |

---

## 3. Discover (Profiling & Career Matching)

| Feature ID & Name | Status | What It Does | Connected Files & Implementation |
|---|---|---|---|
| **F8: Guided Conversation & Profile Builder** | Active | Deterministic offline state machine (5–8 audio/icon prompts) capturing interests, skills, constraints, and family aspirations into a standard profile JSON; online free-mode LLM fallback. | `app/src/screens/DiscoverScreen.tsx`, `api/app/routers/ai.py` |
| **F9: Career Matching & Diversity Re-ranking** | Active | Weighted deterministic scoring algorithm (interest 0.35, try-it 0.20, skill 0.15, constraints 0.20, aspiration 0.10) with mandatory diversity slots (at least 1 vocational, 1 non-STEM, 1 earn-sooner, 1 stretch). | `app/src/engine/engines.ts`, `app/src/screens/DiscoverScreen.tsx`, `content/careers/careers.json` |
| **F10: Try-It Micro-Activities** | Active | 2–3 minute interactive offline simulations across 6 core career families (Tailoring, Electrical, Agri-tech, Healthcare Support, Retail, Communication); captures revealed enjoyment reaction (😀 😐 😞). | `app/src/screens/TryItScreen.tsx`, `content/tryit/activities.json`, `app/src/db/database.ts` |

---

## 4. Learn & Misconception Engine

| Feature ID & Name | Status | What It Does | Connected Files & Implementation |
|---|---|---|---|
| **F11: Learning Pathway Generator** | Active | Shows deterministic 3-step actionable sequence for selected careers mapping skills to lessons, courses (DIKSHA, SWAYAM, Skill India), and entrance exams. | `content/curriculum/pathways.json`, `app/src/screens/DiscoverScreen.tsx` |
| **F12: Competitive & Entrance Exams Directory** | Active | Local directory of verified exams (NMMS, NTSE, ITI/Polytechnic admissions, state rural talent searches) with verified deadlines, eligibility checks, and syllabus links. | `content/opportunities/exams.json`, `app/src/screens/OpportunitiesScreen.tsx` |
| **F13: Misconception-Aware Learn Loop** | Active | Deep Class 10 maths chapter (e.g., Quadratic Equations) concept graph (~8 concepts, ~40 questions). Tagged wrong answers trigger targeted misconception feedback, alternate worked examples, and mastery updates. | `app/src/screens/LearnScreen.tsx`, `content/curriculum/questions.json`, `app/src/engine/engines.ts` |
| **F14: Revise Mode** | Active | Focuses strictly on sub-mastery concepts ordered by prerequisite dependencies for quick 10-minute daily review sessions without streak pressure. | `app/src/screens/ReviseScreen.tsx`, `app/src/db/database.ts` |
| **F15: Study Reminders** | Active | Opt-in, once-a-day student-scheduled reminders surfaced via the in-app Today dashboard and battery-resilient inexact alarms. | `app/src/screens/OpportunitiesScreen.tsx`, `app/src/navigation/RootNavigator.tsx` |

---

## 5. Opportunity & Eligibility Engine

| Feature ID & Name | Status | What It Does | Connected Files & Implementation |
|---|---|---|---|
| **F16: Verified Opportunity Knowledge Base** | Active | Structured database of scholarships, government schemes, apprenticeships, and training centres; includes official URLs, verified dates, and 90-day staleness badges. | `content/opportunities/opportunities.json`, `app/src/screens/OpportunitiesScreen.tsx` |
| **F17: Deterministic 3-Valued Eligibility Engine** | Active | Evaluates scheme rules (class, age, state, gender, income, category, disability) using three-valued logic (`eligible`, `ineligible`, `need_more_info`) with encrypted sensitive local inputs. | `app/src/engine/engines.ts`, `app/src/screens/OpportunitiesScreen.tsx`, `app/src/storage/cryptoStorage.ts` |
| **F18: Application Checklist & Document Tracker** | Active | Step-by-step document requirement checklist with instructions on obtaining certificates, links to official portals, and self-reported application status. | `app/src/screens/OpportunitiesScreen.tsx`, `content/opportunities/opportunities.json` |
| **F19: Low-End Phone Resilient Reminders** | Active | Displays deadline and review alerts on Home screen open; syncs server timestamps to prevent drift from faulty device clocks. | `app/src/navigation/RootNavigator.tsx`, `app/src/sync/syncEngine.ts` |
| **F20: Nearby Training Centre Directory** | Active | District-level offline directory for ITIs, Krishi Vigyan Kendras, and government skilling centres without requiring GPS permissions. | `content/opportunities/opportunities.json`, `api/app/routers/opportunities.py` |

---

## 6. Community Classes & Sustainability Marketplace

| Feature ID & Name | Status | What It Does | Connected Files & Implementation |
|---|---|---|---|
| **F21: In-Lesson "Stuck?" Help Flow** | Active | 4-tiered escalation flow when struggling: 1) Alternate offline explanation, 2) Voice doubt note to class teacher/peers, 3) Concept-matched community class module, 4) Grounded AI assistant. | `app/src/screens/LearnScreen.tsx`, `api/app/routers/ai.py` |
| **F22: Community Module & Doubt Types** | Active | Supports self-paced audio-first modules, class-scoped voice/text doubt threads, cohort-based groups, and teacher-moderated peer tutoring. | `app/src/screens/CommunityScreen.tsx`, `api/app/routers/community.py` |
| **F23: Module Discovery & Selective Enrolment** | Active | Allows browsing classes by concept, language, and size; provides 30s audio sample preview; supports selective chunked lesson downloads with data size warnings. | `app/src/screens/CommunityScreen.tsx`, `web/index.html` |
| **F24: Teacher Mobile Module Builder** | Active | Enables educators to author 3-minute audio lessons, short texts, and 5-question quizzes with optional AI-assisted speech-to-quiz drafting and copyright attestation. | `web/index.html`, `web/app.js`, `api/app/routers/ai.py` |
| **F25: Safety, Moderation & Strike Engine** | Active | Automated regex/STT filtering for profanity and phone numbers, peer report queue, teacher probation tiers, and outcome-based reputation (mastery gain). | `web/index.html`, `web/app.js`, `api/app/routers/admin.py` |
| **F26: Payments & Sponsor Seats (Test Mode)** | Active | Guardian UPI approval flow, mock payment gateway, idempotency key reconciliation, 15% platform fee split, and sponsor seat allocation for NGOs/CSR. | `api/app/routers/payments.py`, `app/src/screens/CommunityScreen.tsx` |
| **F27: Open Badges & Skill Credentials** | Active | Emits verifiable, portable skill credentials and mastery badges following Open Badges JSON standards. | `api/app/routers/doorcard.py`, `app/src/screens/DoorCardScreen.tsx` |
| **F28: Teacher Earnings Dashboard** | Active | Visualizes enrolments, student completion rates, resolved doubts, earned balances, and scheduled UPI payouts. | `web/index.html`, `web/app.js`, `api/app/routers/payments.py` |

---

## 7. Facilitator & Teacher Tools

| Feature ID & Name | Status | What It Does | Connected Files & Implementation |
|---|---|---|---|
| **F29: Class Code & Roster Management** | Active | 6-character class code / QR code generation, offline cached student roster, CSV bulk onboarding, and co-teacher support. | `api/app/routers/classes.py`, `web/app.js` |
| **F30: Teacher Diagnostic Heatmap & Alerts** | Active | Dual-axis concept vs student mastery heatmap using accessible colour + pattern + numbers, top weekly misconceptions, and non-judgmental support alerts. | `app/src/screens/TeacherClassroomScreen.tsx`, `web/index.html`, `web/app.js` |
| **F31: Rule-Based Talent Spotting & Recommender** | Active | Transparent rule-based flags (e.g. +30 mastery gain, top 10% concept speed, Try-it enthusiasm) enabling teachers to recommend opportunities with student acceptance/decline rights. | `app/src/screens/TeacherClassroomScreen.tsx`, `web/app.js` |
| **F32: Classroom Group Session Mode** | Active | Allows one teacher phone to drive an interactive classroom session: audio question broadcast, hand-raise tally input, group misconception review. | `app/src/screens/TeacherClassroomScreen.tsx` |
| **F33: Offline Teacher Operations** | Active | Allows educators to grade, author modules, record audio lessons, and review cached heatmaps with background sync when reconnected. | `app/src/screens/TeacherClassroomScreen.tsx`, `app/src/sync/syncEngine.ts` |

---

## 8. Connect (Partners, Mentors & Door Card)

| Feature ID & Name | Status | What It Does | Connected Files & Implementation |
|---|---|---|---|
| **F34: Verified Partner Onboarding & Listings** | Active | Web portal for NGOs and employers to list vetted apprenticeships, exposure visits, and scholarships with age filters and schema.org standard compliance. | `web/index.html`, `web/app.js`, `api/app/routers/partners.py` |
| **F35: Safe Moderated Mentorship** | Active | Facilitates career Q&A where student voice notes route through teacher approval before reaching verified mentors; zero private 1-on-1 adult-minor DMs. | `api/app/routers/community.py`, `web/index.html` |
| **F36: Student-Owned Door Card** | Active | Shareable verified skills card (QR/expiring link) featuring demonstrated mastery, Try-it highlights, and signed teacher endorsements with guardian consent controls. | `app/src/screens/DoorCardScreen.tsx`, `api/app/routers/doorcard.py`, `web/index.html` |
| **F37: Career "Earn Block" Breakdown** | Active | Transparent career card breakdown showing years to first income, stipend opportunities, training expenses, self-employment pathways, and adult teaching options. | `app/src/screens/DiscoverScreen.tsx`, `content/careers/careers.json` |

---

## 9. Guardian & Accessibility

| Feature ID & Name | Status | What It Does | Connected Files & Implementation |
|---|---|---|---|
| **F38: Guardian Voice Card & Weekly Summary** | Active | 60-second localized parent audio card explaining career duration, training costs, available government subsidies, and optional consented weekly progress updates. | `app/src/voice/voiceService.ts`, `app/src/screens/DoorCardScreen.tsx` |
| **F39: Low-Literacy & Inclusive UI System** | Active | 48dp+ tap targets, high contrast, max 5 actions per screen, single primary CTA, icon + audio pairs on all elements, TalkBack semantic tags, no punitive countdown timers. | `app/src/screens/*`, `web/style.css` |

---

## 10. Core Infrastructure & Offline Sync

| Feature ID & Name | Status | What It Does | Connected Files & Implementation |
|---|---|---|---|
| **INF1: Dual-SQLite Database Architecture** | Active | Isolates read-only versioned `content.db` (FTS5 search, syllabus, careers) from read-write WAL-mode `user.db` (profiles, attempts, mastery, outbox). | `app/src/db/database.ts`, `content/compiler.py` |
| **INF2: Idempotent ULID Sync Client & Server** | Active | Batched background sync engine executing client operations idempotently with ULIDs, server hybrid logical clocks, and delta manifest downloads. | `app/src/sync/syncEngine.ts`, `api/app/routers/sync.py` |
| **INF3: Grounded AI Gateway & RAG Service** | Active | Pluggable LLM adapter (Groq / Sarvam / Gemini / Ollama) with strict JSON schema validation, PII scrubbing, RAG citations, and distress keyword safeguards. | `api/app/routers/ai.py`, `api/app/services/ai_gateway.py` |

---

## Changelog: PRD-aligned English-first rebuild (app/)

Status here is honest: **Built** works in the app today (checked on the Android emulator unless noted), **Partial** has a stand-in, **Not built** is still open.

| PRD feature | Status | What is in `app/` |
|---|---|---|
| F1 Onboarding, language | Built | English UI only. Tap a language to hear its greeting (works offline). Voice pack download per language (`PackCard.tsx`, `packs.ts`) pre-translates 174 lines once online, then audio works offline. Voice-first or text-first, private mode. Bundled APK pack: Not built. |
| F2 Shared profiles | Built | Avatars, optional PIN (hashed), 3-min idle and 5-min background auto-lock, 5-try lockout, forgot PIN via class code, 6-profile warning, delete. Income and category are stored in expo-secure-store (Android Keystore). |
| F3 Consent | Partial | Under-18 profiles upload nothing until consent (`sync.ts`); Home says what is waiting. Teacher records the guardian form in the roster (school-assisted route). Guardian can withdraw, which stops sync and schedules deletion. Token and OTP routes: Not built. |
| F4 Roles | Partial | Student, peer tutor, teacher chosen locally with UDISE code. No server approval or OTP. |
| F5 TTS layers | Partial | Offline Tamil lines, cached translations, device TTS, English fallback with toast, pronunciation dictionary, 4 s timeout. Pre-generated Opus audio and a voice proxy: Not built. |
| F6 STT | Not built | No microphone input; every step has tap options. |
| F8 Guided talk | Built | 7 prompts, resumes after the app is killed, "this is what I understood" review with edit, three separate signals, free-text career with nearest match, distress words stop the flow and show helplines without saving. Free LLM mode: Not built. |
| F9 Matching | Built | Weights in config, diversity slots, top-3 reasons, honest note, nearby alternative, "None of these", low-confidence label. |
| F10 Try-it | Built | 6 families, tip and one retry, reaction outweighs score. |
| F11 Pathway | Partial | Next 3 steps with "see full path". "I already know this" check: Not built. |
| F12/F16/F17/F18/F19 Opportunities | Built | 3-valued eligibility with unknown allowed, asks on tap with audio reason and "ask your guardian", stale badge, closed items greyed, checklist with how-to text, applied date, guardian audio, Today list. Exact alarms and notifications: Not built (in-app Today list only). |
| F13 Learn loop | Built | 8 concepts, 16 questions, every wrong option has its own tag, feedback and example, guess nudge, similar-question retry, alternate explanation after 3 misses. PRD target of about 40 questions: not met. |
| F14 Revise | Built | Below-mastery concepts in prerequisite order. |
| F21 Stuck? | Built | 4 tiers: explain again, ask my teacher (class-scoped), find a class (or ask for one), AI with 8 s timeout and official-link fallback. Voice-note doubts: Not built. |
| F22-F24 Classes, builder | Partial | Find, enrol, sample, selective download, data-saver, test-mode guardian payment, player, quiz, report. Builder is text-based with checks; audio recording, AI drafting and public review: Not built. |
| F29-F31 Teacher | Built | Class code, roster, consent attest, heatmap with shape and number, top misconceptions, who may need help, strength flags with reasons, endorsements, recommendations the student can decline. Runs from the local profiles on the phone. CSV import, QR code: Not built. |
| F32 Group session | Not built | |
| F34, F35 Partners, mentors | Not built | |
| F36 Door Card | Built | Student chooses skills to show, endorsements, expiry and revoke. Shared as text only; no hosted link. |
| F38 Guardian card | Built | "Play for my guardian" on every career, built only from record fields. |
| F39 UI rules | Partial | Icons and speaker on core path, large targets, sticky single primary button. System font scale 200% not verified. |
| INF1/INF2 | Partial | Local JSON store plus append-only outbox with stable op ids. SQLite and a live server sync were not tested. |
