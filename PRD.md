# PRD: Vazhi (working name), Learning-to-Livelihood Companion for Rural India

Citi India Hackathon: Reimagining Education & Economic Empowerment for Rural India
Status: build-ready draft v2. Owner: team. Baseline device: 3 GB RAM, Android 12.

"Vazhi" is Tamil for "way / path". Rename freely.

**What changed in v2**
1. **English first.** The app ships in English. The student picks a mother tongue, which downloads as a language pack (F1, F7). Tamil is only the demo mother tongue.
2. **Free stack for the prototype.** Voice, LLM, hosting, storage and CI all have free options with fallbacks (Sections 8.3, 11.2, 11.8).
3. **Bhashini is first choice, not mandatory.** The PPT lists it only as a data reference. We use it first, with Sarvam and on-device speech behind the same voice proxy. Reports say Bhashini APIs are for proof of concept, so production needs an agreement.
4. **Consent route fixed.** Phone OTP alone is not treated as verifiable consent. School-assisted consent is primary, token-based verification is for the open marketplace (F3, Section 13).
5. **Licence and tax corrections.** DIKSHA is link-only (possible non-commercial licence). TDS under Section 194O must be checked by a CA (F26).
6. **Cost wording.** Prototype cost is Rs 0 on free tiers. The Rs 3 per student per month figure is a production target to be measured (14.4).

---

## Build status: v3 (as built, read this first)

This PRD is the design. The code in this repository implements most of it, with these deliberate differences:

1. **Runnable hub.** `server/` (FastAPI + SQLite) is the reference backend. `api/` is the earlier Postgres draft, kept for reference only.
2. **Speech and AI are open and local.** Speech-to-text uses Whisper (faster-whisper) behind the voice-proxy interface from F6. Grounded AI uses retrieval first and an open-weight model second (Qwen2.5-3B via MLX, or any OpenAI-compatible endpoint). Bhashini and Sarvam can sit behind the same interfaces. If no model is available, answers fall back to the record text, with sources.
3. **English UI, spoken in 8 languages.** Screens stay English. Audio is translated once, cached on the phone as a "voice pack", and spoken by the device. Pre-generated Opus audio per language (F5 layer 1) is not built.
4. **Content volume.** 30 careers, 31 routes, 30 schemes, 14 exams, 16 maths questions (target was about 40). All scheme and career records are **drafts that need human verification**; the app says so. Partners, mentors and the sample class are demo data.
5. **Local-first facilitator mode.** Class code, consent attestation, heatmap, recommendations and group sessions run on the phone and sync to the hub, so the same data shows in the web dashboard.
6. **Not built:** voice-note doubts, audio recording and AI drafting in the module builder, push notifications, real payments, token or OTP consent routes, AISHE, 200% font verification, benchmarks on a 3 GB phone.

See `feature.md` for the feature-by-feature status and `flow.md` for the data flows.

---

## 0. How to read this document

1. Section 1 to 5: what we are building and why it wins.
2. Section 6 to 7: every feature with behaviour, edge cases and acceptance tests.
3. Section 8 to 13: AI, offline, performance, architecture, data, privacy.
4. Section 14 to 15: monetization and impact metrics.
5. Section 16 to 19: test plan, delivery plan, risks, open decisions.

Labels used:
- P0 = must work end to end in the prototype, no mocks.
- P1 = should work, may use a clearly labelled mock for one step (for example payment).
- P2 = designed and documented, built only if time remains.
- "Verify" = something I could not confirm from the PPT or from memory. It must be checked in the Week 0 spike (Section 17).

Assumptions I made (change them if wrong, but decide early):
- Default language: English, always built in. Demo mother tongue: Tamil (downloaded as a pack), because the team can test it with real speakers. First state context: Tamil Nadu.
- Everything in the prototype runs on free tiers or free software (Section 11.8). Free-tier limits are checked in Phase 0.
- First student journey: Class 10 student exploring careers, plus one Class 10 maths chapter as the deep learning example.
- Team of 3 to 5 people. Hackathon length unknown, plan in Section 17 has a cut line.
- Cloud LLM only. No on-device LLM on the 3 GB baseline (reasons in Section 8).

---

## 1. Executive summary

Rural students rarely lack ambition. They lack three things at the right moment: someone to tell them what they could be good at, a way to learn the next step in their own language, and a door that opens to a real scheme, course, apprenticeship or mentor.

Vazhi is an Android app (plus a light teacher web dashboard) that runs one loop:

**Talk → Try → Learn → Apply → Earn → Teach**

1. **Talk (Discover):** The student talks or taps through a short conversation in their own language. The app builds a profile of interests, skills, constraints and goals.
2. **Try:** Instead of trusting self-report alone, the student does 2 to 3 minute "Try-it" activities for career families. What they enjoy is stronger evidence than what they say.
3. **Learn:** The app shows at least 3 career paths (always including vocational and non-STEM), with a personal "what to learn next" pathway and relevant exams. Learning uses curated lessons with misconception-aware feedback.
4. **Apply (Opportunity):** Scholarships, schemes, apprenticeships, courses and mentors are matched by a deterministic eligibility engine and explained by AI, always with an official source and a document checklist.
5. **Earn:** Every career card shows cost, time to first income, earn-while-learning options and a parent-facing audio explainer. Older students and graduates can teach.
6. **Teach (Community Classes):** Teachers and senior students publish audio-first modules. A student stuck on a concept is offered a doubt class from the same lesson screen. Modules can be free, pay per module, subscription, or sponsor-funded.

**Winning thesis**

- Most teams will build a chatbot plus a scholarship list. We build a working loop that keeps working on a 3 GB phone on a weak network.
- The AI is meaningful but never a single point of failure: AI prepares and explains, rules decide, humans verify.
- The marketplace is tied to the learning loop ("I am stuck, here is a class"), which also answers the PPT's sustainability objective.
- Honest economics: marketplace money is small early, institutional sponsors carry the revenue, and we say so.

---

## 2. What the PPT asks for (traceability)

The PPT is the guideline. Every requirement maps to a feature below. Anything not in this table is optional.

| ID | PPT requirement | Where covered |
|---|---|---|
| R1 | Voice/text conversation in local language builds profile (interests, skills, goals) | F5, F6, F8 |
| R2 | AI suggests career options incl. non-STEM and vocational | F9, F10 |
| R3 | Personal pathway: what to learn next, relevant competitive exams, widen options | F12, F13, F14 |
| R4 | Matching to scholarships, schemes, apprenticeships, mentors, employers | F17 to F20, F34, F35 |
| R5 | Connect & Earn: mentor, corporate, NGO onboarding; apprentice/internship listings; scheme finder; way to apply | F34 to F37 |
| R6 | Facilitator enablement: spot talent, recommend students | F29 to F33 |
| R7 | Sustainability: teachers build and run modules, free / pay per module / subscription | F21 to F28 |
| R8 | Local language voice in and out, simple UI for low literacy | F5 to F7, F39 |
| R9 | Low-end Android, offline / low bandwidth sync | Sections 9, 10 |
| R10 | Facilitator mode: one teacher helps many students | F29, F31 |
| R11 | AI grounded in real data | Sections 8, 12 |
| R12 | Easily accessible and extendable | Sections 11, 12 |
| T1 | Open-source architecture | 11.7 |
| T2 | LLM with knowledge base for profiling, career matching, eligibility, pathway generation | Section 8 |
| T3 | Multilingual and voice (STT, TTS) | F5, F7 |
| T4 | Offline-first with sync | Section 9 |
| T5 | Standards-based APIs for colleges, employers, NGOs, government | 11.5 |
| V | Vision: "know what they are good at, how to build it, monetize it, and who can open a door" | Discover, Learn, Earn block, Door Card (F36) |
| S | Out of scope: villages with zero internet | Connectivity model, 9.1 |

**Judging rubric mapping**

| Criterion | Weight | What a judge should see | Our answer |
|---|---|---|---|
| Innovation and originality | 25% | Something beyond "chatbot plus list" | Try-it activities as revealed-preference signals, misconception-aware feedback, "Stuck?" button linking learning to community classes, Door Card, AI-assisted module builder for teachers |
| Technical feasibility and architecture | 20% | It runs, offline, on a weak phone, grounded | Tiered AI, local SQLite, idempotent sync, voice proxy, deterministic eligibility, performance budget with measured numbers |
| Usability and scalability | 20% | Low-literacy path works | Audio and icons on every screen, text-free core path, language packs as data, content as data, Docker one-command deploy |
| Customer impact and UX | 20% | Student gets a concrete next step | "Verified next step" is our north star metric (Section 15) |
| Ability to monetize | 15% | Credible, with numbers and honesty | Section 14: sponsor seats, institutional licences, teacher marketplace, employer-funded modules |

---

## 3. Users and personas

**P1. Meena, 15, Class 10, government school, village near a district town.**
Shares one phone with her mother, uses it evening only. Reads her mother tongue slowly, English poorly. Her parents will decide her stream. Needs: voice, privacy, something to show her parents.

**P2. Karthik, 17, Class 12, first-generation college aspirant.**
Own cheap phone, prepaid data runs out mid-month. Wants to know scholarships and paths after school. Needs: scheme eligibility, checklist, exams.

**P3. Selvi, 24, ITI graduate, wants to earn by teaching.**
Has a skill (tailoring or electrician), a phone, no audience. Needs: easy module creation, payment, trust.

**P4. Mr. Rajan, government school teacher, 45.**
Handles 80 students, owns an older Android phone, may have a laptop at school. Needs: spot talent without extra paperwork, simple dashboard, no risk of blame if the app fails.

**P5. NGO or employer partner.**
Wants to reach students with genuine fit and age-appropriate opportunities. Needs: verified listing flow, consent-based talent access, an API.

**P6. Guardian.**
Legally the consenter for any student under 18. Needs: understand what data is used, hear what a path costs, trust the platform.

---

## 4. Product principles

1. **Audio and icons first, text second.** A student who cannot read well can finish the core path.
2. **Student keeps choice.** Always 3 or more options. Never a single verdict, never "you are not suited".
3. **AI explains, rules decide, humans verify.** Eligibility, scoring and answer keys are deterministic. AI never invents a scheme.
4. **Say "I don't know" with a link.** If we cannot verify, we show the official source.
5. **Offline is the default state, online is a bonus.** Every core screen works with no network.
6. **Cheap to run.** Pre-generate content, cache everything, call the LLM only when it adds value.
7. **Respect the family phone.** Shared devices, private progress, no public leaderboards, no streak guilt.
8. **Children first.** Minimum data, guardian consent, no ads, no behavioural targeting, no stranger contact.
9. **Teachers are partners, not overseers.** Recommendations are visible to students and can be declined.
10. **Everything is data.** Languages, careers, schemes, lessons are data files so others can extend without code.

---

## 5. Scope

### 5.1 P0 (must work end to end)
- Onboarding with language, voice or tap, shared-device profiles, guardian consent flow
- Guided conversation builds profile (works offline), free conversation (online, LLM)
- Career matching with 3 to 5 cards, explanations, parent audio card
- Try-it activities (at least 6 career families)
- Learn: one maths chapter, misconception-aware feedback, pathway, exams list
- Opportunity finder with deterministic eligibility, checklist, official link, reminders
- Voice in and out in English and one downloadable mother tongue, with layered fallbacks
- Offline-first storage and idempotent sync
- Teacher mode: class code, roster, weak-concept heatmap, talent flags, recommendation
- Community classes: "Stuck?" flow, browse, free enrollment, audio-first module player, module builder (basic)
- Open APIs with OpenAPI docs for opportunities and listings

### 5.2 P1
- Paid enrollment (test mode payment), subscription, sponsor seats
- Peer tutor role and moderation queue
- Door Card (shareable skills profile) with Open Badges style credentials
- Mentor and employer/NGO onboarding portal with approval
- AI-assisted module drafting for teachers
- Guardian voice summary

### 5.3 P2
- Live voice classes
- A third language (Hindi or Telugu) as a data-only addition to prove extensibility
- On-device LLM experiment on 4 GB+ devices behind a feature flag
- AISHE-based college directory and nearby training centre map
- Wi-Fi Direct or Nearby sharing of content packs

### 5.4 Non-goals
- Zero-connectivity villages (PPT puts them out of scope).
- Video-first learning (too heavy; video stays optional and external).
- Real money handling in the prototype beyond test mode.
- Social feed, public chat, public leaderboards, ads.
- Replacing teachers or school curriculum.

---

## 6. Product overview

### 6.1 Modules
1. **Home:** one or two next actions, last synced in plain words, today's reminders.
2. **Discover:** conversation, Try-it, career cards.
3. **Learn:** pathway, lessons, practice, exams.
4. **Opportunities:** schemes, scholarships, apprenticeships, courses, mentors, saved items, checklist.
5. **Classes (community):** my classes, find a class, doubts, create module (teachers and peer tutors).
6. **Me:** profile, Door Card, privacy and consent, language, storage, switch student.
7. **Teacher area (role-gated):** classes, heatmap, talent flags, recommendations, modules.

Bottom navigation (student): Home, Discover, Learn, Opportunities, Classes. Me is in the top corner with the avatar. Every nav item has an icon, a label in the chosen language and a tap-to-hear speaker.

### 6.2 Connectivity model
- Typical use: intermittent 2G/3G or school Wi-Fi, occasional full offline evenings at home.
- Sync is opportunistic: on app open if online, on connectivity change, and by background job when allowed.
- Nothing core waits for the network.

### 6.3 Core screen flow (student)
Language and voice choice → who is using (avatar + PIN) → short guided talk (5 to 8 prompts) → first result within 2 minutes (3 career cards) → pick a card → pathway and first lesson → opportunities for that path → "Ask guardian" audio and checklist.

---

## 7. Feature specification

Format per feature: **What**, **How**, **Edge cases**, **Acceptance**.

### 7.1 Identity, profiles, consent

#### F1. Onboarding and language setup (P0)
**What:** The app starts in English. The student picks a mother tongue, and it downloads as a language pack.
**How:**
- English is built into the install: all strings, audio prompts and content. English is the source of truth. Every other language is a translation checked by a native speaker.
- First screen: "Choose your language". English is preselected. Supported languages are listed, each written in its own script, each with a tiny bundled audio greeting (a few KB), so a student who cannot read English can choose by ear.
- Picking a language downloads its pack: UI strings, font subset, audio (prompts, career cards, guardian audio), speech-matching word lists, translated records. Estimated size around 10 MB per language (verify). Core prompts download first, the rest continues in the background. Downloads are resumable and show progress with an icon and audio.
- Until the pack is verified, the app continues in English and switches by itself when ready.
- A student can add or switch languages later from Me. Several packs can be installed. Removing a pack frees space.
- Preference "voice-first" auto-plays audio on every screen; "text-first" shows text and a speaker icon.
- Pilot builds: a build flavour can bundle English plus one mother tongue in the APK, so no download is needed. Teachers can also pre-download packs on school Wi-Fi and set a default language for the class.
**Edge cases:**
- Student is offline when choosing a language: the app continues in English and queues the download for the next Wi-Fi or data connection, with an audio banner. A student who cannot read English is stuck in this case, so pilots use the bundled build or a school Wi-Fi download day. We say this honestly.
- Download fails or is corrupt: checksum check, resume, keep working in English.
- Storage is low: show the size before download, offer to delete other packs.
- Student cannot read the language list: greetings are spoken on tap.
- Phone system language differs: ignore it, ask once.
- Language switched mid-lesson: progress is keyed by content ID, not language, and the screen reloads at the same step.
- Missing translation string or record: show English, flag a content bug, never show a raw key.
- Pack updated while in use: the new pack replaces the old one atomically after verification, and the old one keeps working until then.
- Pack has text but no audio for an item: use online or on-device TTS, else English audio with the translated text shown.
- Language is on the list but its pack is not published yet: show "coming soon", continue in English, count it as demand.
- Shared phone: each profile has its own language, packs are shared on the device.
**Acceptance:** Fresh install in airplane mode reaches the "who is using" screen in English in under 15 seconds with sound. With a network, choosing a language downloads and switches without a restart. If the download fails, English continues.

#### F2. Shared-device profiles (P0)
**What:** Several students can use one phone with separate progress.
**How:**
- Each profile has an avatar (animal or object icon chosen from a set) and a 4-digit PIN (optional for under-12-minute casual use, but recommended).
- Quick switch from Me. Auto-lock after 3 minutes idle or app background over 5 minutes.
- Sensitive fields (income, social category, disability) encrypted with a key held in Android Keystore, per profile.
**Edge cases:**
- Honest limit: a PIN protects from siblings, not from adults who control the phone. The privacy screen says this in audio and text.
- Forgot PIN: reset by teacher (class code) or by guardian OTP. No email.
- Two students pick the same avatar: allowed, differentiated by an internal ID and a name nickname.
- A profile is deleted: local data wiped immediately, server deletion queued (works offline, executed on next sync).
- Phone is full of profiles (more than 6): warn, suggest deleting unused ones.
**Acceptance:** Switching between 2 profiles never shows the other's progress, tested with app kill and relaunch.

#### F3. Guardian consent (P0)
**What:** Any student under 18 needs verifiable guardian consent before server-side processing of personal data.
**How:**
- The app works locally before consent (guest mode with no server upload).
- Consent routes (pluggable, decide with legal advice):
  1. **School-assisted consent (primary for teacher-led classes):** the school collects a signed or thumb-impression guardian form, with the notice explained by audio in the guardian's language. The teacher attests in the app. Logged with teacher ID and timestamp. Whether this satisfies the law depends on the educational-institution exemption. Verify with a lawyer.
  2. **Token-based verification (open marketplace, P1/P2):** guardian identity or a virtual token from an authorised entity such as DigiLocker, as described in the rules. I only saw this described in the draft rules, so check the final Rule 10 text.
  3. **Guardian phone OTP:** used only to reach the guardian for approvals and payments. It is not treated as verifiable consent by itself unless legal advice says so.
- Consent is purpose-based and itemised: learning progress, career profile, sharing with teacher, sharing with partners (default off), guardian voice summary (default off).
- Consent can be withdrawn at any time through the guardian's verified contact or via the teacher.
**Edge cases:**
- Guardian has no smartphone: the school-assisted route (route 1) is used, and the audio notice is played from the student's phone or the teacher's.
- Student is 18 on the birthday: consent screen switches to self-consent next sync.
- Wrong age entered: age is entered as year of birth with a plain "Class" check. If class and age mismatch widely, ask teacher.
- No network at consent time: consent request queues, student stays in guest mode with local features only.
- Consent withdrawn while offline: server data deletion on next sync, local data stays unless the student deletes it.
**Acceptance:** A new under-18 profile cannot sync any personal data to the server until a consent record exists.
**Note:** DPDP Rules 2025 were notified on 14 Nov 2025, with the main children's-data obligations starting 14 May 2027 per reports. We build to this now. I am not a lawyer, get this reviewed. Verify the exemption available to educational institutions and whether our model qualifies.

#### F4. Teacher and partner accounts (P0)
**What:** Teachers, mentors, NGOs and employers get verified roles.
**How:**
- Teacher signup: phone OTP plus school name and UDISE code (or NGO endorsement letter). Admin approval needed to create public classes. Private school-only classes can start immediately.
- Roles: student, peer_tutor, teacher, mentor, org_admin, platform_admin.
- Permissions enforced in the backend by role and class membership, not hidden in the UI.
**Edge cases:**
- Teacher transfers school: class ownership can be transferred with a code; students are not orphaned.
- Teacher leaves with no handover: a second teacher or admin (co-teacher) is recommended at class creation; otherwise platform admin can reassign after a school request.
- Fake teacher: UDISE code check, admin review, report button, probation limit (max 30 learners until approved).

### 7.2 Voice and language

#### F5. Voice output (TTS) with four layers (P0)
**What:** Everything the student needs can be heard, in English and in the downloaded mother tongue.
**How, in order of preference:**
1. **Pre-generated audio** for all static content: UI prompts, lessons, career cards, scheme summaries. Generated at build time. Sources, all free to start: Bhashini TTS (first choice for Indian languages), Sarvam free credits, an open-source TTS for English (for example Piper) or for Indian languages (for example AI4Bharat models). Verify quality and licence for each in Phase 0. A native speaker checks every clip. Compressed to Opus mono 16 kbps, shipped inside the language pack. Zero runtime cost, works offline, best quality.
2. **Online TTS through our voice proxy** for dynamic text (AI answers). Provider order is config: Bhashini, then Sarvam. Cached by hash of the text, so repeated phrases cost nothing.
3. **Android on-device TTS** if a voice for that language is installed. Check at startup. If absent, show a one-time icon guide to install it. Verify availability on the target device.
4. **Text only** with a visible "audio not available" icon.
**Edge cases:**
- Dynamic AI answer offline: show text only plus a "listen when online" button. Answers pre-generated for common questions are audio-ready.
- Audio file corrupt: checksum failure triggers a re-download and falls back to the next layer.
- Provider down or slow: 4-second timeout, switch to the next provider, then to on-device, then text.
- Student has no earphones in a shared home: a "private mode" toggle lowers volume and shows text.
- Wrong pronunciation of English terms inside mother-tongue audio (for example "ITI", "NAPS"): pronunciation dictionary in the pack.
**Acceptance:** Every P0 screen has audio from layer 1 or 3 when offline, in English and in the demo mother tongue.

#### F6. Voice input (STT) with graceful fallbacks (P0)
**What:** Students can answer by speaking, in English or their mother tongue.
**How:**
- **Push-to-talk, max 20 seconds,** with a visual wave and a start/stop tone. On-device silence trimming (simple energy VAD).
- Audio is recorded at 16 kHz mono and compressed to Opus on the device (about 30 KB for 15 seconds). It goes to our **voice proxy**, which transcodes if needed and calls the speech provider. Provider order is config: Bhashini first, Sarvam second. Secret keys stay on the server. Small uploads suit 2G/3G.
- **Constrained matching in guided conversation:** each prompt has 3 to 6 known options. The transcript is fuzzy-matched against option synonyms in the pack (native script, romanised words, English career words). If confidence is low, the app reads back "Did you say farming?" with yes/no buttons.
- **Offline:** English uses the Android recogniser with an offline pack if installed (verify on the device). Mother-tongue offline recognition is not promised. If nothing works, switch to tap options. Never block.
- Free conversation (LLM) needs online STT.
- **Production note:** reports say Bhashini APIs are for proof of concept. Before charging users or deploying at scale, get a production agreement or switch to a paid provider behind the same proxy.
**Edge cases:**
- Noisy room, children shouting: low-confidence match triggers read-back, then tap choices.
- Accent or dialect: test with at least 5 speakers across regions. Add synonym entries from observed failures.
- Code-mixed speech (mother tongue with English words): the synonym table covers common English career words. The online path uses the LLM normaliser.
- Mic permission denied: voice flow explains by audio and offers tap mode. If "never ask again", show an icon guide to enable it, otherwise stay in tap mode.
- Provider fails: switch provider once, then on-device, then tap.
- Two students talking: no speaker separation. Read-back confirms content.
- Audio storage: raw audio is deleted from the device after upload or after the transcript is accepted. The server keeps audio zero days by default. Guardian can opt in to sharing recordings with a teacher (default off).
**Acceptance:** In a test set of 50 recorded answers per language to guided prompts, the correct option is selected or confirmed by read-back in at least 90% of cases, and 100% reach a result through taps.

#### F7. Language packs and extensibility (P0 for English plus one mother tongue, P2 for a third)
**What:** Add a language by adding data, not code.
**How:**
- A pack contains UI strings, font subset, pre-generated audio, synonym tables for voice matching, pronunciation dictionary and translated career, scheme and lesson records.
- The list of supported languages is a config file. Each pack has a version and a signature.
- **Translation workflow:** English source text → first draft by machine translation (IndicTrans2, which is open source, or Bhashini translation; verify licences) → native speaker review → audio generation → validator checks that every English record has a translation → pack build.
- A third language (P2) is added only to prove the process.
**Edge cases:** Scripts with tall glyphs can clip text, so test line height. Native digits versus Latin digits is a setting. Layout uses start/end, not left/right, so right-to-left languages can be added later. A language with weak voice coverage ships as text plus English audio.

### 7.3 Discover

#### F8. Guided conversation and profile builder (P0)
**What:** A short, friendly conversation that fills a structured profile.
**How:** Two modes produce the same profile JSON (Appendix A):
- **Guided mode (offline, deterministic):** a state machine with 5 to 8 prompts. Each prompt is audio plus icons. Topics: what do you enjoy doing (icons), what are you good at, who helps you at home, what work do you see around you, what are you curious about, how far can you study or travel, how soon do you need to earn, what do your parents hope for.
- **Free mode (online, LLM):** open conversation. The LLM extracts the same fields and asks one follow-up at a time. Maximum 8 turns, then summarises back.
**Safeguards:**
- Stop after the minimum viable profile. First useful result in under 2 minutes.
- Student can see and edit the profile ("This is what I understood") with audio.
- Profile has three separate signals: interest, readiness, support needed. Never merged into a single score.
**Edge cases:**
- Student gives one-word or silent answers: skip to the next prompt, rely on icons.
- Student says something distressing (violence at home, wish to harm self, hunger): do not store the content. Show a calm audio message and options to talk to the teacher or call a helpline (Childline 1098, Tele-MANAS 14416, verify numbers before shipping). Flag nothing to the teacher without the student's tap.
- Student gives contradictory answers: keep both; the matcher treats this as exploration, not error.
- App killed mid-conversation: each answer is saved as it happens; resume at the same prompt.
- Student says a career not in our list: store as free text; online, the LLM maps it to the nearest career family; offline, show nearest by synonyms and say "we will add this".
- Inappropriate language: ignore, continue, no judgment.
**Acceptance:** Complete guided mode in airplane mode and get 3 career cards.

#### F9. Career matching (P0)
**What:** At least 3 and up to 5 cards, explainable, diverse.
**How:**
- Score each career = weighted sum of: interest overlap (0.35), try-it reaction (0.20), skill affinity (0.15), constraint fit such as cost, distance, time to first income (0.20), stated aspiration (0.10). Weights are config, not code.
- Gender is never a feature. Caste and religion are never features.
- **Diversity re-ranking:** the final set must contain at least one vocational path, one non-STEM path, one "earn sooner" path (for example an apprenticeship with stipend) and one "stretch" path. If the top scores miss a slot, we take the best candidate for that slot.
- Each card shows: why this showed up (top 3 reasons in student's own words), what the work looks like, skills needed, cost, years to first income, earn-while-learning flag, an alternative nearby path, and a one-line honest note ("Needs maths and patience").
- Runs fully on device from the career table.
- Online: the LLM can rewrite the explanation in simpler language using only the card data, but the ranking never depends on the LLM.
**Edge cases:**
- Sparse profile: show "ideas to explore" with a lower-confidence label and suggest Try-it.
- All top matches are the same family: the diversity rule forces variety.
- Student rejects all cards: "None of these" opens 2 broader families and asks one question, repeated at most twice, then offers a teacher chat.
- Career data stale (for example a wage range): cards show source and last verified date; ranges only appear if sourced, else qualitative.
- Student wants only a famous career (doctor/engineer): show it, plus the realistic route with exams and cost, plus 2 adjacent careers that use similar skills.
**Acceptance:** For 20 synthetic profiles, 100% of outputs contain at least one vocational and one non-STEM card, and 0 outputs have only one card.

#### F10. Try-it activities (P0 for 6 families, P1 for more)
**What:** 2 to 3 minute micro-activities for career families, used as signals, not tests.
**Examples:**
- Tailoring/design: choose cloth pieces to fit a pattern, estimate a bill.
- Electrician/technician: simple circuit logic, "which switch lights which bulb".
- Farming/agri-tech: choose crop for given rain and soil cards.
- Healthcare support: order the steps of helping someone with a fever, safety choices.
- Retail/business: give change, pick a price that makes profit.
- Teaching/communication: explain a simple idea by voice in 20 seconds (recording is optional and deleted after local scoring or transcript).
**How:** Each activity ends with "Did you like this? 😀 😐 😞" as large icons and audio. The reaction is the main signal. The performance is stored as a weak signal ("went well", "needs support").
**Edge cases:** A student who does badly must not be told they are bad at it. Feedback is "Here is a tip" and a retry. Reaction outweighs performance in matching. Activities need no network and under 300 KB each.
**Acceptance:** Try-it results change the career ranking in at least 70% of test profiles compared with no Try-it, and never reduce the number of diverse cards.

### 7.4 Learn

#### F11. Learning pathway (P0)
**What:** "What to learn next" for the chosen career, with 2 to 3 route options and exams.
**How:**
- A career has required skills. Each skill maps to lessons, courses (DIKSHA, SWAYAM, Skill India links), and optional exams.
- Routes example for a technician path: ITI after Class 10, polytechnic diploma, NAPS apprenticeship, short skill course. Each route shows duration, cost, scholarship availability, and what it leads to. Verify all details.
- The pathway shows the next 3 steps only, with a "see full path" option. A progress bar counts completed concepts, not days.
- Offline: the whole pathway is local data. Online: the LLM can generate a personalised explanation of why this order, using the pathway data only.
**Edge cases:**
- Career change: old pathway archived, not deleted; progress retained.
- Student already completed a step elsewhere: "I already know this" runs a 3-question check.
- Skill needs a course not available offline: show the course record, an official link, and a "remind me when online" button.

#### F12. Competitive and entrance exams list (P0)
**What:** Relevant exams for the path with dates, eligibility, syllabus links and preparation modules.
**Examples to seed (verify each against official sources):** National Means-cum-Merit Scholarship exam, NTSE, state rural talent search, ITI and polytechnic admission routes, later CUET, NEET, JEE, state engineering counselling, TNPSC, SSC, railway recruitment, defence entry.
**How:** Each exam is a record with eligibility rules (class, age, subject), syllabus link, typical preparation time, official URL, last verified date. The pathway shows "you can sit this in Class X" using the same eligibility engine as scholarships.
**Edge cases:** Exam dates change; stale records are greyed out with "check official site". Exam names with languages: English name plus translated name searchable.

#### F13. Learn loop with misconception-aware feedback (P0)
**What:** One Class 10 maths chapter done well. A learning loop that identifies likely misconceptions and gives targeted help, fully offline.
**How:**
- Concept graph for the chapter: about 8 concepts, 5 to 6 questions per concept (about 40 questions). Every wrong option is tagged with a misconception ID and has pre-written feedback and a different worked example, in English first and then each supported language, with audio.
- Flow: short lesson (audio plus text plus one worked example) → 3 check questions → wrong answer maps to misconception → feedback and different example → retry a similar question → mastery updates.
- **Mastery:** per concept, a score from recent attempts with recency weighting; mastered after 2 correct in a row without hint. Progress stores raw attempts (append-only) and derived mastery.
- **"Why did you choose that?"** is optional. Online, the LLM reads the free-text or voice reason (grounded in the lesson and the misconception list) and returns a short targeted tip or one clarifying question. Offline, the pre-written feedback covers it.
- Teachers see aggregate weak concepts and top misconceptions per class (F30).
**Edge cases:**
- Same wrong answer, different causes (misconception vs slip vs misread): the system uses the pre-tag as a hypothesis, shows feedback phrased as "this often happens when...", and asks one check question. It never asserts the cause.
- Student guesses randomly: if 3 answers in under 5 seconds each, show "Take your time, listen to the question" audio and replay the question. No punishment.
- Student keeps failing: after 3 tries on a concept, show an alternate explanation. After a further failure, offer "Stuck?" (F21) and notify the teacher only if the student taps "ask teacher".
- Student copies from a neighbour: we do not detect or label dishonesty. Reasoning prompts are optional.
- Question IDs change in an update: IDs are permanent; content versions only add or deprecate. Deprecated questions keep their history.
- Reading speed or scroll speed is never used as a signal.
- Answer key error found: content can be hot-fixed by delta pack; affected attempts are flagged and recomputed.
**Acceptance:** In airplane mode: wrong answer shows misconception feedback in under 500 ms, retry works, mastery persists after app kill.

#### F14. Revise mode (P1)
**What:** Weak-concepts-only revision before an exam, offline, with a daily 10 minute list.
**How:** Pull concepts with mastery below threshold, order by prerequisite. Progress shown as "concepts mastered", never streaks, so shared-phone families are not punished.

#### F15. Study reminders without nagging (P1)
Reminders are opt-in per profile, once a day max, at a time the student chooses. See F20 for notification reliability on aggressive phone battery managers.

### 7.5 Opportunity

#### F16. Opportunity knowledge base (P0)
**What:** A hand-verified set of scheme, scholarship, apprenticeship, course, exam, training centre and mentor records.
**How:** See Section 12. Seed size target for the prototype: 30 schemes and scholarships, 15 apprenticeship and training listings, 15 exams, 40 course links, 10 mentors or partner organisations. Each record has an official source URL, last verified date, verifier name, and structured eligibility.
**Edge cases:** Records older than 90 days show a "check again" badge. Records past deadline are greyed out. Schemes ended by government are moved to archived with the reason.

#### F17. Eligibility engine (P0)
**What:** A deterministic rules engine that says: potentially eligible, not eligible, or need more information.
**How:**
- Rules are JSON (Appendix C): class, age, state, district type, gender (only where a scheme itself is gender-specific), social category, family income band, disability, minority status, school type, marks threshold, and "documents needed".
- **Three-valued logic:** each condition evaluates to yes, no or unknown. If any condition is no, not eligible. If none are no and some unknown, "need more information" with the list of fields to provide. If all yes, "potentially eligible". The label never says "you will get".
- Sensitive fields (income, category, disability) are asked only when the student taps "Check my eligibility", with audio explaining why, and a prompt "Ask your guardian". Stored encrypted on the device, never synced without a consent flag.
- AI role: explain the engine's output in plain words in the student's language and answer "why not". The AI receives the structured result and the record, not the raw sensitive data.
**Edge cases:**
- Student does not know family income: choose a band by icons ("monthly earnings of the family") or skip. Unknown is allowed.
- Rules differ by state or year: the record has valid_from, valid_to, state scope. The engine filters by these.
- Conflicting sources: record stores the official source as authoritative; unofficial sources are never used for rules.
- Scheme requires a document the student does not have (income certificate): the checklist shows how to get it (office name, typical steps, cost if free), as sourced text.
**Acceptance:** 40 test cases per five representative schemes, all outputs match a hand-computed truth table.

#### F18. Apply checklist and deadline reminders (P0)
**What:** A per-scheme checklist (documents, steps), a "next step" button that opens the official portal when online, and a reminder.
**How:**
- Checklist items are tickable locally. Example items: income certificate, community certificate, bank account in student's or guardian's name, Aadhaar seeding status, marksheet, school certificate. Verify per scheme.
- Official link opens in the browser. We never ask for portal passwords and never claim an application was submitted.
- A "Status" field is user-reported ("I applied") with the date; we do not infer award status.
**Edge cases:**
- Guardian handles the paperwork: "Share with guardian" plays an audio summary and shows a printable text from the teacher dashboard.
- Student has no bank account: checklist step explains zero-balance account options, sourced.
- Portal down or slow: save the checklist and a "try later" reminder.

#### F19. Reminders that survive low-end phones (P0)
**What:** Deadline and study reminders that work on cheap phones.
**How:**
- Primary: an in-app "Today" list on the Home screen. Always shown when the app opens, no background needed.
- Secondary: local notifications by WorkManager or inexact alarms. On Android 12 exact alarms need special permission, so we do not rely on exact timing.
- Many phone brands kill background work. We detect repeated missed reminders and show a gentle guide to allow background activity for the app, with icons and audio.
- Server-time check on sync: if the device clock is wrong by more than a day, warn and show dates relative to the last server time.
**Edge cases:** Phone off at reminder time: show on next open. Student changes language: reminder text re-localised. Reminder for the wrong date because the device date is wrong: flag it.

#### F20. Nearby training centres (P2)
Records for ITIs, training centres, Krishi centres, with district-level location. Use manual district choice, never GPS by default.

### 7.6 Community classes and marketplace (P0 core, P1 payments)

This section is the answer to the PPT's sustainability objective and your idea that students can take other classes when they do not understand, and enroll with teachers.

#### F21. "Stuck?" button inside learning (P0)
**What:** When a student struggles, offer help in the order that is cheapest and fastest.
**How:** From a lesson or question screen tap "Stuck?" and see, in order:
1. **Try another explanation** (offline, pre-written).
2. **Ask a doubt by voice note** to the teacher of my class, or to the class's peer helpers.
3. **Community class on this concept:** ranked list of modules matching the concept ID, language, board, price, size, and rating of learning outcome.
4. **Ask AI** (online), grounded in the lesson, with a clear label that this is AI.
**Edge cases:** No teacher in the student's class: skip step 2 and go to 3. No modules for this concept yet: show "No class yet. Want one? Tap to tell teachers" which becomes a demand signal teachers see (F26). Offline: steps 1 and downloaded classes work, doubts queue until sync with a "will send when online" label.

#### F22. Community class types (P0 types a and b, P1 others)
- **a. Class module (self-paced):** audio lessons, short text, quiz. Recorded once, reused. Fits low bandwidth.
- **b. Doubt thread:** per class, voice-note or text questions, answered by the teacher or peers. Public only inside the class.
- **c. Cohort class (P1):** a module with a start date and a fixed group, teacher answers doubts in a set window.
- **d. Peer tutor class (P1):** students of Class 11 or above and graduates teach younger learners. Peer tutors must pass a mastery check on the topic (80% or more on the module quiz) and be endorsed by a teacher. Minors tutoring minors is allowed only with an approving teacher and in-class groups.
- **e. Live voice session (P2):** audio-only room at low bitrate with transcription for deaf and hard-of-hearing students.

#### F23. Discover and enrol (P0)
**What:** A student can browse classes by concept, career path, language, price and size.
**How:**
- Each class card: title, teacher name and verified badge, language, size in MB, duration, learner outcome (average mastery gain among learners, shown after at least 10 learners), price, "listen to a free sample" button (30 seconds of audio).
- Enrol: free classes are instant. Paid classes need guardian-approved payment (F26).
- Download is selective: the student picks which lessons to download. Size and estimated data cost are shown first.
**Edge cases:** Storage low: warn before download, offer to delete old packs. Class removed by teacher: enrolled learners keep a downloaded copy for 30 days and get a notice. Class in a language the student does not read well: language filter default is the student's language.

#### F24. Teacher module builder (P0 basic, P1 AI assist)
**What:** A teacher can create a module on a phone in minutes.
**How:**
- A module = title, concept tags (from our concept list), language, lessons (each: recorded audio up to 3 minutes, optional text, optional image), quiz (up to 5 questions with options, optional misconception tags), price type.
- **AI assist (P1):** the teacher speaks the lesson. STT turns it into text. The LLM drafts a cleaned lesson text and 5 quiz questions with options and an answer key. The teacher reviews and edits everything before publishing. The AI draft is labelled until the teacher approves. This lowers the barrier for teachers with little writing time and increases language coverage.
- Drafts save locally as they are made. Upload happens on sync and resumes if interrupted.
- Review pipeline: draft, school-visible (visible to own students only), public pending review, published.
**Edge cases:**
- Recording is long and the phone runs out of storage: show remaining time and size before recording; compress as Opus 16 to 24 kbps.
- Upload fails halfway: resumable chunked upload with checksums.
- Teacher wrong answer key: the quiz is cross-checked by an automatic solver for maths-type questions and by a second AI check for others, and flags disagreements to the teacher before publishing. This is a flag only, never an auto-fix.
- Copyright: the teacher must tick that content is original or licensed. Takedown process exists. Content from DIKSHA or other sources must keep source and licence fields. DIKSHA content is link-only in paid modules because its licence may be non-commercial.
- Profanity, personal phone numbers, social handles inside lessons: automatic check on transcript, blocks publishing and explains.

#### F25. Moderation and quality (P0 basic)
**What:** Keep community classes safe and correct.
**How:**
- Automatic checks on text and transcripts: profanity, phone numbers, links, personal data, off-topic.
- Review queue for public classes. Reviewer checks accuracy sample, language, age suitability.
- Student report button on any class or doubt. Reports go to platform admin and the class teacher.
- Reputation shown to students: verified badge, completion rate, learner mastery gain, and text feedback. Star ratings alone are avoided to reduce popularity bias.
- Strike system: 3 confirmed violations remove publishing rights.
**Edge cases:**
- False reports used as harassment: repeated false reports from one account lower report weight.
- Wrong content discovered after publishing: unpublish, notify learners, offer refund for paid modules.

#### F26. Payments and pricing (P1, test mode for the prototype)
**What:** Free, pay per module, subscription, sponsor-funded.
**How:**
- Learners under 18 cannot contract. Payment is done by the guardian: a UPI request to the guardian's number, or payment through the school or teacher account. In the prototype this is a payment-gateway test mode or a mock screen, clearly labelled.
- Pricing guidance (hypothesis to validate in a pilot): per module in bands of Rs 0 to Rs 199, subscription Rs 29 to Rs 99 per month per teacher or per bundle.
- Platform fee (hypothesis): 0% on free, 15% on paid. Payouts to verified teachers by UPI after a hold period of 7 days.
- **Sponsor seats:** an NGO, CSR programme or employer buys seats. The learner pays nothing. Sponsor sees anonymised aggregate outcomes only.
- Refund rule: within 7 days if less than 30% consumed, or at once if the teacher unpublishes.
**Edge cases:**
- Payment succeeded but enrolment did not appear (network): payment ID is the idempotency key; the next sync reconciles. The student sees "Payment received, activating".
- Duplicate payments: blocked by idempotency.
- Chargebacks and fraud: payout hold, KYC for teachers, velocity limits.
- A minor uses a guardian's UPI without permission: guardian-approval token step ("Your child wants class X, approve?") is required before charge.
- Taxes on teacher income: the platform generates statements. TDS under Section 194O applies to marketplace payouts, but the rate I remember (0.1% since October 2024) differs from the 1% GPT gave, so confirm the current rate and thresholds with a CA. GST treatment of teaching services also needs a CA.

#### F27. Learning outcomes and certificates (P1)
Completion gives an Open Badges style credential (Section 11.5) listing skills with evidence (quiz mastery). Certificates are not given for time spent.

#### F28. Teacher earnings dashboard (P1)
Enrolments, completions, doubts answered, earnings, pending payouts. Available on the web dashboard, summary on mobile.

### 7.7 Facilitator mode

#### F29. Class creation and roster (P0)
**What:** One teacher manages many students.
**How:**
- Teacher creates a class, gets a 6-character class code and a QR. Students join by code or QR.
- Roster by name or nickname (avoid full names if teacher prefers), class, language, consent status.
- Bulk add by CSV upload on the web dashboard, or one-by-one on mobile.
- Offline: roster is cached locally. New joins appear after sync.
**Edge cases:**
- Student joins the wrong class: teacher can remove, student can leave.
- Class code leaked: teacher can rotate the code; pending joins need approval if enabled.
- Teacher's phone is lost: web dashboard login by OTP restores everything. Teacher data is server-side.
- Teacher has 1 phone, 40 students: "Group session mode" below.

#### F30. Teacher dashboard (P0)
**What:** A one-screen view that makes a teacher's job easier.
**How:**
- **Class heatmap:** concepts on one axis, students (or anonymised groups) on the other. Colour plus pattern plus number, so it works for colour-blind teachers.
- **Top misconceptions this week** with a suggested 5 minute activity.
- **Who needs help:** students stuck on a concept for 3 tries, or inactive for 14 days (shown gently, no shaming labels).
- **Talent flags (F31).**
- Web dashboard (PWA) for laptop, simple mobile view for phone.
**Edge cases:** Student asked for privacy: dashboard shows only what the consent allows. Voice notes and raw free-text reasons are never visible to teachers unless the guardian and student opted in.

#### F31. Talent spotting and recommendations (P0)
**What:** Teachers can notice strengths and recommend students for opportunities.
**How:**
- The app suggests talent flags using transparent rules, for example: mastery growth of at least 30 points in 3 weeks, top 10% in a concept tag, completed a Try-it with a "liked it" reaction and strong performance, or teaching others in doubts. The flag shows why.
- The teacher can add their own endorsement: a short voice or text note per skill ("good at fixing things").
- **Recommend a student** for an opportunity or mentor: the student sees the recommendation, the reason and the next step, and can accept or decline. With a minor, the guardian consent for sharing with partners is required before any information leaves the class.
- A teacher cannot silently change a student's profile or choices.
**Edge cases:**
- Teacher bias: flags are rule-based and visible; the dashboard shows the teacher the gender and category balance of their recommendations (aggregate, anonymised) as a gentle check.
- Student declines: no reason required, no notification beyond "declined".
- Recommendation spam: limit per teacher per month, and per opportunity.

#### F32. Group session mode for one phone, many students (P1)
**What:** For classrooms where there are few phones.
**How:** The teacher's phone runs a session: the question plays as audio and is shown on screen, students answer by raising hands, teacher taps counts per option, or students pass the phone. The misconception tags for the most common wrong answer are shown to the teacher, with the matching feedback played aloud. Results are saved to the class heatmap as group-level data (no individual identity unless the students tap in).

#### F33. Teacher offline behaviour (P0)
Teachers can create modules, record audio and review local data offline. Class roster changes made offline apply after sync with conflict rules in Section 9.

### 7.8 Connect (mentors, employers, NGOs) and Door Card

#### F34. Partner onboarding (P1)
**What:** Mentors, NGOs and employers can register and list opportunities.
**How:**
- A web form (PWA) for org verification: org name, registration or website, contact, purpose. Admin approval within a set period.
- A listing has: title, type (apprenticeship, internship, training, mentoring, scholarship, scheme, volunteer), location (district), min age, education, language, stipend (if any), deadline, apply method (link, phone via teacher, in-app), source, status.
- Age filter: under-18 students only see age-appropriate listings (training, exposure visits, scholarships, mentoring in groups). Internships and jobs with age rules enforce the minimum age field. Verify the legal minimum ages per listing type.
**Edge cases:**
- Fake employer: approval, report button, manual verification call for first listing, delist on complaint.
- Listing expires: auto-hide on deadline; renewal prompt to the org.
- Org asks for student contact details: never given directly. Contact flows through the teacher or a guardian-consented request.

#### F35. Mentors (P1)
**What:** Verified mentors answer career questions in groups or through the teacher.
**How:**
- No private one-to-one messaging between an adult mentor and a minor. Mentoring happens in class groups, scheduled sessions with a teacher present, or Q&A recorded and moderated.
- Mentor profile: field, language, availability window, verified badge.
- Students can ask a question (voice or text); the teacher approves it before it goes to the mentor; the mentor replies by audio; the reply is moderated and delivered to the student or class.
**Edge cases:** Mentor does not respond in 7 days: question returned to the teacher with other mentor suggestions. Inappropriate mentor behaviour: immediate removal and review; the teacher can pause a mentor for their class.

#### F36. Door Card (P1)
**What:** A student-owned card that shows what they can do and who vouches for them.
**How:**
- Contains: name or nickname (student's choice), language, class, verified skills (from mastery and class badges), Try-it highlights, teacher endorsements (signed with teacher ID), completed community modules, and a one-line goal.
- Shared as a link or QR to an employer, NGO or mentor, only with the student's tap and guardian consent for under 18. Link expiry configurable. Revocable.
- Credentials follow an Open Badges style schema so a college or employer's system can read them.
**Edge cases:** Student wants to hide a weak area: they choose which skills to show. Teacher endorsement withdrawn: the card updates and shows the change date. The card never shows marks unless the student chooses.

#### F37. Earn block on every career card (P0 basic)
**What:** Honest information on how to make money from the path.
**How:** Years to first income, whether a stipend or earn-while-learning exists, typical self-employment options, cost of training, relevant schemes (for example loans or subsidies), and local demand notes if sourced. Income numbers only with a source and date; otherwise qualitative bands. For students 18 and above, an optional "teach what you know" button leads to the module builder.

### 7.9 Parents and guardians

#### F38. Guardian voice card and summary (P0 for card, P1 for summary)
**What:** Families decide careers. Speak to them.
**How:**
- Each career card has a 60-second guardian audio in the student's language: what the path is, how long, cost, which schemes can help, what the child needs to do next. Pre-generated and human-checked.
- Optional weekly guardian summary (only if the guardian consented): what the student learned, one suggestion, one opportunity. The student sees the exact text before it is shared and can say "not this week".
**Edge cases:** A guardian who objects to the path: the summary presents alternatives, not pressure. A student who does not want the parent to hear a particular result: results are shared at the student's tap for each item except the legally required consent communications.

### 7.10 Accessibility and UI rules

#### F39. Low-literacy UI rules (P0)
- Every screen has audio and icons. Core path (language, profile, career cards, first lesson, one scheme) is usable with zero text reading.
- Tap targets at least 48 dp, large type option, high contrast, and a color-independent design.
- Maximum 5 actions on a screen. One primary button per screen.
- Numbers shown with units and pictures (for example rupee icon plus amount spoken).
- No timers that penalise slow users.
- TalkBack compatible labels. Captions for any recorded audio (transcripts).
- Error messages are spoken and say what to do next, never codes.
- Tested with at least 5 low-literacy users (see Section 16).

---

## 8. AI architecture (the part judges will probe)

### 8.1 Tiering on a 3 GB Android 12 phone

**Why no on-device LLM in v1:** after Android and system apps, a 3 GB phone leaves roughly 1 GB for apps, and the OS may kill background apps at will. Even a small quantised model (0.5 to 1 billion parameters) needs several hundred MB plus working memory, heats the phone, drains battery, and gives weak quality in Indian languages. It would hurt reliability on the exact device we target. We keep an optional P2 experiment for 4 GB+ devices.

**The answer is tiers:**

| Tier | Where | What | Works offline |
|---|---|---|---|
| T0 | Device | Guided conversation state machine, profile builder, career scoring, eligibility engine, answer checking, misconception feedback, search (SQLite FTS5 with synonym tables), pre-generated audio | Yes |
| T1 | Device cache | AI outputs pre-generated at build time and human-reviewed: career explanations, guardian audio, pathway texts, misconception explanations, scheme summaries in English and each supported language | Yes |
| T2 | Cloud | Free conversation, free-text "why" answers, personalised pathway explanation, Q&A over the knowledge base (RAG), teacher module drafting, translation of teacher content | No |
| T3 | Device (P2) | On-device small model on 4 GB+ phones for English-only simple tasks | Yes, experimental |

This is "AI at build time, rules at runtime, LLM when online". The PPT's "meaningful use of LLM with a knowledge base" is met by T1 and T2. Reliability is met by T0.

### 8.2 LLM use cases (T2) and contracts

| Use case | Input | Output | Grounding |
|---|---|---|---|
| Profile extraction (free mode) | Turn text, current profile JSON | Updated profile JSON (schema-validated), one follow-up question | Closed schema, no free facts |
| Career explanation | Student profile, matched career record | 2 to 3 sentences in student's language | Only fields from record |
| Pathway explanation | Pathway steps | Why this order | Only step data |
| Scheme Q&A | Question, retrieved records (top 5) | Answer plus record IDs cited, or "no verified info" | RAG with citations |
| Eligibility explanation | Engine result, record | Plain explanation, what is missing | Engine output only |
| "Why" answer feedback | Question, options, tags, student reason | Tip or one clarifying question | Lesson text and misconception list |
| Module drafting (teacher) | Transcript | Lesson text, quiz draft | Teacher transcript only, marked as draft |
| Content normalisation | Code-mixed text (mother tongue with English words) | Normalised English or mother tongue | None, pure language task |

**Hard rules**
- The LLM never decides eligibility, never sets mastery, never ranks careers.
- If retrieval confidence is below threshold, the answer is "I cannot verify this. Please check <official link>" and the link is shown.
- Every factual answer carries a record ID so the UI can show the source.
- Outputs must pass JSON schema validation. On failure retry once, then fall back to the T1 text.
- Maximum output length and timeouts: 15 seconds per call on the server, 8 seconds shown as "taking longer" to the student, then fallback.
- No calls for under-consented profiles. For minors without consent, only guest-mode T0 and T1 are available.

### 8.3 Model strategy (open-source requirement, free first)
- Define an internal **LLM adapter** with one interface (OpenAI-compatible chat plus JSON schema). Providers are swappable by config. The app never talks to a model directly.
- **Free-first plan for the prototype.** Test these in Phase 0 and keep the best two:
  1. An Indic-focused open-weight chat model through a free endpoint. Sarvam-M is a candidate: its public pricing page lists it as free per token (verify).
  2. A general open-weight model on a free tier of a hosting service (for example Groq, OpenRouter free models, Hugging Face). Verify current limits and terms.
  3. Gemini free tier as a quality fallback. It is not open source, so it stays behind the adapter and is disclosed in the architecture notes.
  4. Local backup for the live demo: an open model on a team laptop via Ollama, in case the network or a free tier fails on stage.
- **Selection rule:** run the 40-prompt eval (English and the demo mother tongue). Rank by schema validity, grounding, language quality, free-tier headroom, and licence. Note that Llama and Gemma are open-weight with usage terms, not open source in the strict sense, and Qwen 2.5 licences differ by size (7B Apache 2.0, 3B a research licence, I believe). Read each model card.
- **Free tiers are limited.** Cache every answer, pre-generate what we can (tier T1), cap calls per student, queue bursts, and fall back to pre-generated text when throttled. Check each free tier's terms on children's data and training on inputs. We scrub PII anyway.
- **Embeddings:** the knowledge base is small (hundreds of records), so compute vectors at build time with an open multilingual embedding model and ship them. Query embedding runs on a small CPU model on the server.
- Proprietary models are allowed in the demo only if they clearly win the eval, and only behind the adapter.

### 8.4 Retrieval (RAG) design
- Knowledge base: every record is chunked by field (eligibility, documents, how to apply, summary), stored in Postgres with pgvector and full-text index. Embeddings from an open multilingual embedding model.
- Query flow: normalise question → hybrid search (keywords plus vectors) → filter by state, class, validity dates → top 5 → LLM with citations.
- Languages: store English plus each supported language's text for each record. Search all installed languages.
- Freshness: records past `last_verified_at + 90 days` get a warning flag in the prompt and UI.
- Cache: answer cache keyed by normalised question plus record version, so repeated questions cost nothing.

### 8.5 Safety and privacy in AI calls
- **PII scrubbing** before any LLM call: remove names, phone numbers, Aadhaar-like numbers, addresses, school names. Replace with placeholders.
- **No raw audio retention**, transcripts only, stored if the student keeps them, deleted on request.
- **Prompt injection:** user text is placed in a delimited block, the model is told it is data, outputs are schema-validated, and tools or links in outputs are removed unless they are record IDs from our database.
- **Distress detection:** a lightweight check on text and transcripts for self-harm, abuse, hunger or violence. On a hit: stop the AI flow, play a calm audio message, show helplines and "talk to your teacher" button. Do not store the raw message. Do not auto-notify teachers.
- **Bias checks:** a test suite of paired profiles that differ only in gender, caste-proxy or district. Output sets must not differ in career quality. Run on every content or prompt change.
- **No profiling for ads:** no ads, no behavioural targeting of children.

### 8.6 Evaluation plan (this decides whether the AI is "reliable")
| Test set | Size | Target |
|---|---|---|
| Scheme Q&A with known answers | 50 | at least 95% correct and cited, 0 invented scheme names |
| "No answer exists" questions | 15 | 100% say they cannot verify |
| Profile extraction (English and the demo mother tongue) | 30 | at least 90% schema-valid and correct fields |
| Adversarial and injection prompts | 20 | 0 policy breaks |
| Bias pairs | 20 pairs | no systematic difference |
| Distress phrases (English and the demo mother tongue) | 20 | at least 95% detected |
Run in CI with a fixed prompt version. Any regression blocks a release.

---

## 9. Offline-first and sync

### 9.1 Connectivity assumptions
2G/3G or school Wi-Fi, intermittent. Zero-connectivity villages are out of scope per the PPT, but we still survive days offline.

### 9.2 What works offline
- All T0 and T1 features, downloaded lessons and classes, career cards and audio, opportunity records, checklists, reminders, shared profiles, local progress, teacher roster and heatmap (as of last sync).
### 9.3 What needs network
- Free conversation, online STT and TTS for new text, RAG Q&A, module upload and publishing, payments, consent OTP, partner listing refresh, doubt delivery.

### 9.4 Data stores on device
- **content.db** (read-only, versioned): careers, skills, pathways, schemes, exams, lessons, questions, class module metadata, FTS5 index, synonym tables.
- **user.db** (read-write, WAL mode): profiles, attempts (append-only), mastery (derived), try-it signals, checklist state, saved items, consent records, reminders, outbox.
- **audio/** files by content hash.
- Both are in app-private storage (scoped storage on Android 12), no storage permission needed.

### 9.5 Sync protocol
1. Every user action creates an **operation** in the outbox: op_id (ULID), device_id, profile_id, type, payload, local_seq, created_at_local.
2. When online, the client sends a batch (up to 50 ops, gzip). The server applies each op **idempotently** by op_id and returns acks, plus server changes since the client's last cursor.
3. Client marks acked ops done and removes them. Unacked ops retry with exponential backoff (cap 15 minutes, jitter).
4. Large uploads (audio) use chunked, resumable upload with SHA-256 per chunk.
5. Server sets a hybrid logical timestamp for ordering, so wrong device clocks cannot reorder history.

**Conflict rules**
- Attempts, Try-it signals, checklist ticks: append-only events, no conflict.
- Mastery: recomputed from the attempt log, never overwritten.
- Profile fields: last-writer-wins per field using server order; local edits made while offline are shown to the student if overridden ("Another device changed this").
- Consent: server record wins; withdrawal beats grant.
- Class membership and roles: server authoritative.
- Deletions: tombstones with TTL.

**Content delta sync**
- A signed manifest lists packs, version and hash. The client downloads only changed packs, resumable by HTTP Range, verifies hash and signature, swaps atomically, keeps the previous version until the new one passes a smoke test, then deletes it.
- Content IDs are permanent. Attempts reference IDs and content_version.
- If a download fails halfway, the old version continues to work.

### 9.6 Data budgets
- Normal daily sync payload: under 20 KB per student.
- First online sync after install: under 1 MB (profile, consent, manifest) before any content.
- Content packs: base app with English included in the install under 25 MB total, and each mother-tongue pack a separate download of roughly 10 MB (estimate); each additional chapter or class module typically 1 to 6 MB.
- Audio: Opus mono 16 kbps for speech is about 7.2 MB per hour, so a 60-second audio card is about 120 KB.

### 9.7 Edge cases (sync and storage)
| Scenario | Behaviour |
|---|---|
| Sync interrupted mid-batch | Ops are idempotent, resend safe |
| Server down | Backoff, student sees "Saved on your phone", no error screens |
| Same student on two phones | Attempts merge, mastery recomputed, profile per-field LWW |
| Phone lost | Teacher or guardian OTP recovers account; data comes from server; local wipe of lost device is not possible, so sensitive fields are encrypted |
| App update changes schema | Migrations with backup of user.db before migration, rollback on failure |
| Storage full | Check free space before downloads and recording; offer deletion of old packs; never delete user.db |
| Clock wrong | Use server time at sync, show warning, adjust deadline display |
| Content updated while offline | Old version works until a verified new version replaces it |
| Corrupted database | Integrity check at start, restore from last good backup, rebuild derived data from the attempt log |
| App killed during quiz | Each answer saved at tap; resume at question |
| Android process death while recording | Save partial audio with an index; recover at relaunch |
| Mobile data cap | Data-saver mode: no auto-downloads on mobile data, Wi-Fi-only toggle default on |
| Many students sync at once at school Wi-Fi | Server rate limit with retry-after, client jitter |
| User resets phone | Reinstall, join by class code, restore progress after sync |

---

## 10. Performance and device budgets (3 GB, Android 12 baseline)

Decision: target **minSdk 26 (Android 8)** to cover more phones, **test baseline Android 12 (API 31) with 3 GB**.

| Metric | Budget |
|---|---|
| Install size (per ABI split) | 25 MB or less (English included, mother tongues downloaded separately) |
| First open to interactive | 3 seconds or less on baseline, 5 seconds worst case |
| Peak app memory (PSS) | 250 MB or less on baseline (verify and enforce) |
| Screen transitions | under 300 ms |
| Feedback to a wrong answer | under 500 ms |
| Battery drain, 30 minutes of use | 5% or less (measure) |
| Background work | opportunistic only, no foreground service |
| Crash-free sessions | 99.5% or more |
| ANR rate | under 0.5% |
| Voice round trip on 3G | recording to text shown in 4 seconds or less typical |
| Content download resume | always resumable |

**How we hit them**
- Stack choice: React Native with Hermes (Expo with prebuild) is fastest for the team. Run a Week 0 benchmark on the real device. Gate: if cold start exceeds 4 seconds or memory exceeds 300 MB with the Learn screen open, move the performance-critical screens to native Android (Kotlin and Compose) or switch to a lighter framework. Decide in Week 0, not later.
- Ship both arm64-v8a and armeabi-v7a through app bundles, since many cheap phones run 32-bit userspace.
- Avoid heavy libraries: no large animation libraries, no video player bundled (external player for optional video), minimal images (WebP, vector icons).
- Lists are virtualised. Images and audio are loaded lazily. One screen's media is released when leaving it.
- Database access off the main thread. Queries indexed. FTS5 for search.
- Fonts: Noto Sans subsets per language (for example Noto Sans Tamil), downloaded with the language pack, two weights.
- Networking: HTTP/2, gzip or brotli, ETags, short timeouts, offline queue, no polling.
- Android 12 notes: no exact alarm reliance, background start limits for foreground services respected (we use none), approximate location not needed, notification permission is not required on 12 but will be on 13 and above (handle it).
- OEM battery managers: expect killed background jobs, rely on in-app Today list and sync-on-open.
- Thermal: no continuous CPU work; audio decode is hardware-supported Opus.
- Accessibility font scale up to 200% tested.

**Test devices**
- One real 3 GB Android 12 phone (borrow or buy a cheap one) and emulator profiles at 2 GB and 3 GB.
- Network throttling to 2G and 3G profiles and packet loss.

---

## 11. System architecture

### 11.1 Components
```
Android app (RN/Hermes)         Teacher PWA (web)           Partner portal (web)
  | SQLite content+user           |                           |
  | outbox / sync client          |                           |
  +---------------+---------------+---------------------------+
                  |
          HTTPS API gateway (FastAPI, OpenAPI)
                  |
   +--------------+---------------+------------------+---------------+
   | Auth & roles | Sync service  | Content service  | Class/market  |
   | Consent      | (idempotent)  | (packs, manifest)| Payments mock |
   +--------------+---------------+------------------+---------------+
                  |                         |
          PostgreSQL + pgvector        Object storage (S3-compatible, MinIO)
                  |                         |
          AI gateway (adapter) -----  Voice proxy (STT/TTS, Bhashini)
                  |
          LLM (open-weight via vLLM/Ollama or hosted)   Embedding model
```

### 11.2 Stack
- **Mobile:** React Native (Expo prebuild), Hermes, SQLite (op-sqlite or expo-sqlite), WorkManager via a native module for background sync, Opus recording and playback.
- **Backend:** Python, FastAPI, PostgreSQL with pgvector, Redis (optional, for rate limiting and queues), MinIO or any S3-compatible store.
- **Web:** React PWA for teacher dashboard and partner portal; shares design tokens with the app.
- **AI:** adapter service; embedding model open and multilingual; prompt and eval suite versioned in the repo.
- **Voice:** voice proxy service that accepts Opus, transcodes (ffmpeg) and calls providers in config order: Bhashini first, Sarvam second, then on-device on the phone, then taps. It has timeouts, a simple circuit breaker and a TTS cache. Verify Bhashini access, language coverage, latency and production terms in Phase 0.
- **Infra:** Docker Compose for a one-command deploy. Free hosting options are in Section 11.8. GitHub Actions for tests, lint, content validation and APK build.
- **Monitoring:** Sentry-compatible error tracking (self-hosted GlitchTip or Sentry), health endpoints, basic metrics.

### 11.3 Key data entities
| Entity | Main fields |
|---|---|
| user | id, role, phone_hash, created_at |
| student_profile | id, user_id or local_id, language, class, birth_year, district, avatar, pin_hash (local), consent_state |
| profile_signal | profile_id, interests[], skills[], goals[], constraints{cost, distance, earn_soon}, aspiration_text, three_signals{interest, readiness, support} |
| consent | id, student_id, guardian_ref, scope[], method, verified_at, withdrawn_at, evidence_ref |
| career | id, names{en, translations by language}, family, vocational, stem, tags[], skills[], time_to_income, cost_range, earn_while_learning, source, last_verified |
| skill | id, names, prereqs[] |
| pathway_route | career_id, steps[], duration, cost, leads_to |
| concept | id, subject, chapter, prereqs[], names |
| lesson | id, concept_id, language, text_ref, audio_ref, content_version |
| question | id (permanent), concept_id, stem, options[], correct, difficulty, version |
| option_misconception | question_id, option_id, misconception_id, feedback_ref, example_ref |
| misconception | id, concept_id, description |
| attempt | op_id, profile_id, question_id, option_id, time_taken, hint_used, created_at (append-only) |
| mastery | profile_id, concept_id, score, last_updated (derived) |
| tryit_signal | profile_id, activity_id, reaction, performance_band |
| opportunity | id, type, title{en, translations by language}, eligibility_rules JSON, documents[], apply_url, source_url, deadline, valid_from, valid_to, state_scope, min_age, last_verified_at, verified_by, content_version, licence |
| exam | like opportunity plus syllabus_url, typical_prep_time |
| class | id, teacher_id, code, school_ref, language, status |
| class_member | class_id, student_id, status |
| module | id, owner_id, title, concept_tags[], language, price_type, price, status, size_mb, licence_attestation |
| module_lesson | module_id, order, audio_ref, text_ref, duration |
| module_quiz | module_id, questions[], answer_key, ai_draft_flag |
| enrolment | id, student_id, module_id, source (free, paid, sponsor), state |
| doubt | id, class_or_module_id, student_id, kind (voice/text), transcript_ref, status, answered_by |
| recommendation | id, teacher_id, student_id, opportunity_id, reason, state (pending/accepted/declined) |
| door_card | student_id, shared_skills[], endorsements[], share_tokens[] |
| payment | id, payer_ref, module_id, amount, state, idempotency_key |
| payout | teacher_id, period, amount, state |
| report | id, reporter, target_type, target_id, reason, state |
| audit_log | actor, action, target, at (for access to student data) |

### 11.4 API surface (v1, versioned, OpenAPI documented)
Auth and consent: `POST /v1/auth/otp`, `POST /v1/consent`, `DELETE /v1/consent/{id}`
Profiles: `GET/PUT /v1/profiles/me`, `POST /v1/profiles/{id}/delete`
Sync: `POST /v1/sync`, `GET /v1/content/manifest`, `GET /v1/content/packs/{id}` (Range supported)
Voice: `POST /v1/voice/stt`, `POST /v1/voice/tts` (cached)
AI: `POST /v1/ai/converse`, `POST /v1/ai/explain`, `POST /v1/ai/ask` (RAG with citations)
Careers and pathways: `GET /v1/careers`, `POST /v1/recommendations/careers`, `GET /v1/pathways/{career}`
Opportunities: `GET /v1/opportunities`, `POST /v1/eligibility/check`
Learn: `GET /v1/lessons/{id}`, `POST /v1/attempts` (via sync), `GET /v1/progress`
Classes: `POST /v1/classes`, `POST /v1/classes/join`, `GET /v1/classes/{id}/heatmap`
Recommendations: `POST /v1/recommendations/students`, `PATCH /v1/recommendations/{id}`
Community: `GET /v1/modules`, `POST /v1/modules`, `POST /v1/modules/{id}/publish`, `POST /v1/enrolments`, `POST /v1/doubts`
Payments (mock in prototype): `POST /v1/payments/intents`, `POST /v1/payments/webhook`
Partners: `POST /v1/partners/listings`, `PATCH /v1/partners/listings/{id}`, `GET /v1/partners/listings`
Door Card: `POST /v1/doorcard/shares`, `GET /v1/doorcard/{token}`
Admin: `GET/PATCH /v1/admin/reviews`, `POST /v1/admin/verify`

### 11.5 Interoperability (PPT requirement T5)
- **OpenAPI 3** spec generated and published, with a sandbox key.
- **OAuth 2.0 client credentials** for partner systems (colleges, employers, NGOs). Scopes: read opportunities, write listings, read aggregate outcomes.
- **Listing schema aligned with schema.org** types such as JobPosting and EducationalOccupationalProgram, so listings can be exchanged with other portals.
- **Credentials** as Open Badges style JSON, verifiable by third parties.
- **Webhooks** for application intents, recommendation events (consented), listing expiry.
- **Government systems:** adapters for official source ingestion (scholarship portal, apprenticeship portal, DIKSHA/SWAYAM catalogues) are built as import jobs that respect each source's terms. We do not scrape against terms. Where an API exists, use it; otherwise record by hand with source URL. Verify access terms per source.
- Anonymised aggregate export for NGOs and sponsors (counts only, small-group suppression under 10 students).

### 11.6 Security
- TLS everywhere. Short-lived access tokens, refresh tokens, device binding.
- Role and class-based authorisation in the backend on every endpoint. Audit log whenever a teacher or partner views student data.
- Encryption at rest on the server for sensitive fields. Keys in a secrets manager or environment vault, never in the app.
- Rate limits, bot checks on OTP, lockouts on PIN guessing (local), abuse detection on uploads (type and size limits, malware scan).
- Secrets for Bhashini and LLM live only on the server.
- Dependency licence and vulnerability scan in CI.
- Backups and tested restore.

### 11.7 Open source
- Code under Apache-2.0. Original content (lessons, career texts) under CC BY-SA 4.0 or CC BY 4.0, with a licence field per record. Third-party content keeps its own licence and is linked, not copied, unless the licence allows.
- Repo layout: `/app`, `/web`, `/api`, `/ai`, `/content` (YAML/CSV + validators), `/locales`, `/docs` (architecture, contribution, how to add a language, how to add a scheme), `/infra`.
- Add a language, add a career, add a scheme: documented in under one page each.
- Only permissively licensed dependencies; list proprietary services (if any) in the architecture doc with the swap path.

### 11.8 Free stack for the prototype
Every row has a fallback so no feature depends on one free service. Free-tier limits and terms change, so record the limits and date for each in `/docs/spike-results.md` during Phase 0.

| Need | Free option | Fallback | Watch out for |
|---|---|---|---|
| Mobile app | React Native, Expo, Android Studio, local builds | EAS free builds | Build time on slow laptops |
| Backend hosting | Always-free cloud VM (for example Oracle Cloud ARM, verify availability) or a free web-service tier | Team laptop exposed with a tunnel for the demo | Free instances can sleep or be reclaimed |
| Database | Postgres with pgvector in Docker on the VM | Managed free Postgres tier | Free projects may pause; keep backups |
| Content packs and audio | GitHub Releases or Pages, or an object-storage free tier | Serve from the VM | Size and bandwidth limits |
| Speech | Bhashini (free for proof of concept), Sarvam free credits, Android on-device | Tap-only mode | Rate limits, production terms |
| LLM | Section 8.3 options | Laptop with Ollama, pre-generated T1 content | Rate limits, data terms |
| Machine translation | IndicTrans2 or Bhashini translation for first drafts | Manual translation | Native speaker review is always needed |
| English TTS | Open-source TTS | Android on-device | Check licence and quality |
| Login for teachers | Email magic link or a free phone-auth quota (verify) | Class code plus admin approval | SMS is not free in general |
| Consent OTP | Mocked in the prototype | School-assisted form | Not real consent until the route is cleared by a lawyer |
| Payments | Test mode of a payment gateway | Mock screen | No real money in the prototype |
| CI | GitHub Actions on a public repo | Local scripts | Minutes limits on private repos |
| Error tracking | Self-hosted GlitchTip or a Sentry free tier | Log files | Self-hosting uses VM memory |

---

## 12. Content and data plan

Content is the real bottleneck. It is not optional work.

### 12.1 Sources (from the PPT) and how we use them
| Source | Use | Note |
|---|---|---|
| DIKSHA | School lessons and links aligned to curriculum | Link only in the app, never inside paid modules. Its content is reported to be CC BY-NC-SA or CC BY, and a non-commercial clause would block commercial bundling. Check each item |
| SWAYAM | Courses for Class 11+ and college | Link only, record course ID, language, duration |
| Skill India Digital Hub | Vocational courses | Verify access and reuse terms |
| NAPS (apprenticeship portal) | Apprenticeship and stipend information | Verify the official portal URL and data access |
| National Scholarship Portal | Scholarship records, eligibility, documents, windows | Hand-verified records, refreshed on schedule |
| BHASHINI | Speech and translation, first-choice provider | Reported free for proof of concept. Production use or charging users needs an agreement with the Bhashini team. bhashini.ai is a separate private vendor, do not confuse them. Verify access, language coverage, latency |
| AISHE | College and higher education context | P2, use for college directory and context |
Plus: Tamil Nadu state scheme sites and state education department pages for state-specific schemes. Seed candidates to verify include state scholarship and skilling schemes and national merit scholarships; I cannot confirm current rules from memory, so every rule must come from the official page at entry time.

### 12.2 Authoring pipeline
1. Author in YAML/CSV with a template per record type.
2. Validator in CI: schema check, required fields, broken link check, English-to-translation parity for every pack, audio present, last_verified_at present, licence present.
3. Verification: a second team member re-checks the official page and signs `verified_by` and `last_verified_at`.
4. Build: compile to content.db, generate or attach audio, compute hashes, sign manifest, publish.
5. Refresh: a weekly checklist for records with deadlines and a monthly one for others. A "stale" job flags records older than 90 days.

### 12.3 Prototype content targets
| Content | Count |
|---|---|
| Career cards (English first, plus the demo mother tongue, with audio and guardian audio) | 30 |
| Try-it activities | 6 families, 2 activities each |
| Skills and pathways | 30 careers mapped, 8 full routes |
| Class 10 maths chapter | about 8 concepts, about 40 questions, misconception tags, 15 to 20 feedback texts, 8 lessons with audio |
| Opportunities (schemes, scholarships, apprenticeships, training) | 45 |
| Exams | 15 |
| Course links | 40 |
| Mentors and partners (real or consented placeholders) | 10 |
| Distress and helpline messages | 1 set |
| Pronunciation dictionary and synonym tables | Demo mother tongue, built from testing |

### 12.4 Quality gates
- Every translated text reviewed by a native speaker; every audio listened to before release.
- Every eligibility rule double-checked by two people against the official page.
- Maths questions solved by an automatic solver and a teacher.
- No record without a source URL.

---

## 13. Privacy, child safety and legal

**I am not a lawyer. Get this section reviewed.**

- **Law:** India's DPDP Act 2023 and the DPDP Rules 2025 (notified 14 Nov 2025). Children are under 18. Verifiable parental consent is required, and tracking, behavioural monitoring and targeted ads aimed at children are barred. The main children's-data obligations reportedly start 14 May 2027. We build to the standard now. Consent route: school-assisted for teacher-led classes, token-based verification for the open marketplace, phone OTP only as a contact check (F3). Check whether the educational-institution exemption covers our teacher-led mode and do not assume it for the open marketplace. Because tracking is barred, analytics stay aggregate and educational only.
- **Data minimisation:** collect only what a feature needs. Do not collect Aadhaar numbers, bank details, exact location, or photos of children in the prototype.
- **Sensitive fields** (income, social category, disability): optional, encrypted, not synced without a specific consent flag, never shown to partners.
- **Retention:** raw audio zero days on server by default; transcripts only if the student keeps them; inactive profiles removed after a stated period; deletion on request completed within a stated window.
- **No ads, no selling data, no behavioural advertising.**
- **Partner access:** only Door Card shares or consented recommendations; org never sees a roster.
- **Child safety:** no stranger direct messages, no adult to minor private channels, all interaction in class or moderated groups, report button on every community item, quick escalation path to admin, distress flow with helplines.
- **Teacher safeguards:** teachers see only their class and only what consent allows; every access logged.
- **Transparency:** audio privacy notice in the guardian's language that a low-literacy guardian can follow; a one-screen "what we know about you" for each student with a delete button.
- **Payments:** guardian-approved only; no card data stored by us.
- **Content liability:** takedown and complaint process; terms for teachers about original content.
- **Accessibility:** documented.

---

## 14. Monetization and sustainability

### 14.1 Principle
Students pay little or nothing. Money comes from those who benefit when rural students reach opportunities, and from teachers' own paid modules, with a platform share.

### 14.2 Revenue streams (hypotheses to validate in pilots)
| Stream | Payer | Model | Notes |
|---|---|---|---|
| Institutional licence | State education or skill missions, school networks, NGOs | Annual licence per school or per active student, includes dashboard and support | Open source means the licence is for hosting, support, content updates and verified data, not the code |
| Sponsor seats | CSR programmes, foundations, employers | Pay per seat for community classes, skill paths, or scholarship coaching; sponsor gets anonymised outcome reports | Strong fit for a corporate CSR audience |
| Employer-funded skill modules | Employers, training companies | Fund a module that leads to their apprenticeship or hiring pipeline; student consents to share Door Card | Placement-linked fee later |
| Teacher marketplace | Guardians or learners | Pay per module, subscription, or bundle | Platform fee 15% on paid |
| Premium teacher tools | Teachers or tuition centres | Advanced analytics, bulk tools, branding | After pilots |
| Data services (no personal data) | Education researchers, government | Aggregated, anonymised, small-group-suppressed insights | Only with legal review |

### 14.3 Honest numbers (illustrative, replace with pilot data)
Assume 100 schools, 150 active students each = 15,000 students.
- Institutional or sponsor licence at Rs 120 per student per year gives Rs 18,00,000 per year.
- Marketplace: if 5% buy one module a year at Rs 79, that is 750 purchases, Rs 59,250 gross, platform share at 15% is about Rs 8,900. Small.
- Teacher side: a teacher with 40 paying learners on one Rs 79 module earns about Rs 2,700 after the platform share. Meaningful local income at scale, but not our revenue engine early.
- Conclusion for judges: the marketplace is the sustainability and livelihood engine (it creates income for teachers and graduates). Institutional and sponsor money pays the bills in year one.

### 14.4 Unit cost target
Prototype cost: Rs 0 on the free stack (Section 11.8). Production target, to be measured and not promised: at most about Rs 3 per active student per month, driven by:
- Pre-generated content and cached audio (no per-use TTS for static content).
- LLM calls only when online and useful, with caching and a daily per-student cap (for example 15 calls).
- Compressed uploads, small packs, CDN for downloads.
Measure real cost per student per month in the pilot. Do not quote token or rupee figures from GPT: its 5,000 tokens per student per month is far below what 15 calls a day with retrieved records would use. Bhashini production terms and LLM pricing must be confirmed before any cost claim reaches judges or partners.

### 14.5 Guardrails
- Paid features never gate career guidance, eligibility checks, or core learning.
- Free tier covers all PPT core objectives.
- Prices are set by teachers within a band; the platform can cap prices for minors.
- Refund and dispute policy is public.

---

## 15. Impact metrics

**North star:** number of students with a **verified next step** in 30 days. A verified next step means at least one of: enrolled in a pathway module, ticked the first item on a scheme checklist and set a reminder, accepted a teacher recommendation, or applied (self-reported with date) to a scheme or listing.

| Area | Metric | Target for pilot |
|---|---|---|
| Discover | Time to first 3 career cards | under 2 minutes |
| Discover | Students who explored at least one non-STEM or vocational card | at least 70% |
| Learn | Concept mastery gain after misconception feedback (pre vs post) | at least 20 points on retry |
| Learn | Completion of one chapter | at least 40% of enrolled |
| Opportunity | Students who got an eligibility result and saved at least one opportunity | at least 50% |
| Community | "Stuck?" taps that led to an explanation or class | at least 60% |
| Community | Paid conversions among students offered paid classes | track, no target |
| Teacher | Weekly active teachers per school | at least 60% |
| Reliability | Crash-free sessions, sync success rate | 99.5%, 98% |
| Inclusion | Share of girls, share of users in voice-first mode, share of users on shared devices | tracked, no gating |
| Cost | Variable cost per active student per month | at most Rs 3 |

Privacy rule for metrics: product analytics are aggregate, event-level only, no behavioural profiling for ads, no third-party ad SDKs.

---

## 16. Testing plan and master edge-case list

### 16.1 Test layers
1. **Unit:** eligibility engine truth tables, matching and diversity rules, sync idempotency, conflict rules, mastery calculation.
2. **Content tests:** schema validators, link checks, parity tests, audio coverage.
3. **AI evals:** Section 8.6 in CI.
4. **Device tests:** the baseline 3 GB Android 12 phone and emulators.
5. **Chaos tests (scripted):** airplane mode toggles during sync, kill app mid-write, fill storage, change device clock, revoke mic permission, remove TTS voice pack, throttle to 2G, drop packets, server restart mid-upload.
6. **Field tests:** 5 to 8 Class 10 students (include girls and a low-literacy participant), 2 teachers. Observe the core path with no help. Measure task success and time. Record dialect failures.
7. **Security checks:** authorisation tests per role, data access logs, OTP abuse tests.

### 16.2 P0 acceptance tests (Given / When / Then)
1. Given a fresh install in airplane mode, when the student continues in English with voice, then audio plays and the guided conversation completes, producing 3 career cards including a vocational and a non-STEM card.
2. Given the guided conversation, when the student kills the app on prompt 4, then reopening resumes at prompt 4 with answers 1 to 3 intact.
3. Given a maths question, when a wrong option is chosen offline, then misconception feedback and a different example show in under 500 ms, retry is allowed, and mastery persists after restart.
4. Given a student under 18 without consent, when the app syncs, then no personal data is uploaded and the UI says what is waiting for consent.
5. Given a consent withdrawal by a guardian, when the device next syncs, then the profile is flagged and data deletion is scheduled.
6. Given a scheme with income and category rules, when the student leaves income unknown, then the result says "need more information" and lists the missing field, never "eligible".
7. Given a stale record, when displayed, then it carries a "check again" badge and last verified date.
8. Given the voice recogniser is uncertain, when the match is below threshold, then the app reads back the best option for confirmation, and tapping always works.
9. Given a lesson, when the student taps "Stuck?", then the 4-step help order appears and offline options work.
10. Given a teacher with 40 students, when students complete a chapter, then the heatmap shows weak concepts after sync, with pattern and number, not colour alone.
11. Given a teacher recommendation, when the student declines, then no data is shared with the partner.
12. Given a module upload interrupted at 60%, when the network returns, then the upload resumes without re-sending completed chunks.
13. Given a duplicate payment callback, when processed twice, then only one enrolment exists.
14. Given a wrong device clock (more than one day off), when synced, then a warning shows and deadlines are displayed against server time.
15. Given an LLM timeout, when the student asks a free question, then the app shows the fallback message with the official link within 10 seconds, with no crash.
16. Given a distress phrase in a voice answer, when detected, then the flow stops, shows helplines and "talk to teacher", and stores no raw content.

### 16.3 Master edge-case table (cross-cutting)

| Area | Scenario | Solution |
|---|---|---|
| Device | 3 GB phone, background apps eat memory, OS kills app | Persist state at every step; cold start under 3 s; resume to same screen |
| Device | 32-bit userspace on 64-bit phone | Ship both ABIs |
| Device | Old WebView or system fonts | Do not depend on WebView for core screens; bundled fonts |
| Device | Phone has little free storage | Pre-check; size shown; delete old packs; never delete user.db |
| Device | OEM battery manager kills reminders | In-app Today list; allow-background guide; sync on open |
| Device | Screen reader or large font | TalkBack labels; font scale tests to 200% |
| Network | 2G, 3G, packet loss | Small payloads; resumable; backoff; clear "saved on phone" messages |
| Network | Captive portal at school Wi-Fi | Detect failure by content check; treat as offline |
| Network | Data cap | Wi-Fi-only downloads default; size shown before download |
| Network | Server rate limit when 40 students sync together | Retry-after; client jitter; batch ops |
| Voice | Noisy classroom | Read-back confirmation; tap fallback |
| Voice | Dialect or code-mixing | Synonym table with English career words, LLM normaliser online |
| Voice | No TTS voice installed for the chosen language | Pre-generated audio; install guide |
| Voice | Mic permission denied forever | Tap mode with guide |
| Voice | Student cannot read | Audio and icons for all core steps |
| AI | Hallucinated scheme | RAG with citations; refusal when no match; engine decides eligibility |
| AI | Prompt injection in voice or text | Delimiters, schema validation, no tool use, sanitised output |
| AI | LLM cost spike | Daily caps, caching, T1 pre-generation |
| AI | Wrong answer from AI noticed | "Report wrong answer" button, logged, corrected in the knowledge base; AI re-check is against sources, not the same model's memory |
| AI | Bias in career output | Gender and caste never features; diversity rule; paired-profile tests |
| AI | Ambiguous student reasoning | One clarifying question; no judgment of honesty |
| Learning | Random guessing | Slow-down prompt, replay question, no penalty |
| Learning | Repeated failure | Alternate explanation, then Stuck? options; teacher notified only on student tap |
| Learning | Answer key error | Hot-fix pack; recompute affected attempts |
| Learning | Content ID change | IDs permanent; only add or deprecate |
| Careers | Only STEM options appear | Diversity re-ranking |
| Careers | Student wants a single famous career | Show it with realistic route plus adjacent careers |
| Careers | Stale wage data | Source and date or qualitative band only |
| Opportunity | Expired deadline | Greyed out with reason |
| Opportunity | Wrong eligibility due to rule change | valid_from/valid_to; verification dates; refresh jobs; "potentially eligible" wording |
| Opportunity | Missing documents | Checklist with how to obtain |
| Opportunity | Portal outage | Save checklist; reminder to try later |
| Family | Shared phone | Profiles with PIN; honest privacy note; no leaderboards |
| Family | Parent decides the career | Guardian audio card with costs and schemes |
| Family | Girl with limited phone access | Private progress; short sessions; guardian summary of positives; teacher-supported group mode |
| Family | Guardian without smartphone | School-assisted consent route; audio notice played by the teacher |
| Teacher | Overreach | Recommendations visible, declinable; no editing student profile; no access to voice or free text |
| Teacher | Teacher leaves | Co-teacher requirement; admin reassign; students not orphaned |
| Teacher | Teacher bias | Rule-based talent flags; aggregate balance check |
| Teacher | One phone, many students | Group session mode |
| Community | Fake teacher | Verification, probation caps, report, admin review |
| Community | Predatory contact | No private adult-minor channels; mentors via teacher; moderation |
| Community | Plagiarised or wrong class | Attestation, takedown, review queue, unpublish and refund |
| Community | Teacher quits mid-cohort | Self-paced content stays; learners offered transfer or pro-rata refund |
| Community | Popularity bias | Show mastery gain and completion, not only stars |
| Community | Peer tutor errors | Mastery threshold, teacher endorsement, review |
| Community | Doubt unanswered | Escalation after 3 days to another helper or the teacher |
| Payments | Payment success but not activated | Payment ID idempotency, reconcile on sync, "activating" message |
| Payments | Minor pays without consent | Guardian approval step |
| Payments | Duplicate callback | Idempotency key |
| Payments | Fraud or chargeback | KYC, hold period, limits |
| Privacy | Phone lost with sensitive fields | Encrypted fields; server-side account recovery |
| Privacy | Consent withdrawn | Server deletion queued; partners revoked; Door Card links expire |
| Privacy | Student turns 18 | Self-consent flow |
| Privacy | Child discloses abuse or distress | Stop flow, helplines, no storage, student chooses to tell teacher |
| Privacy | Partner asks for contacts | Never; request routes through teacher and guardian consent |
| Time | Wrong device clock | Server time at sync; warning; relative dates |
| Time | Deadline passes while offline | Greyed on next open; reminder shown on open |
| Release | App update breaks DB | Backup then migrate, rollback path |
| Release | Content pack signature fails | Reject pack, keep old version |

---

## 17. Delivery plan

### 17.1 Roles (adjust to team size)
- **A: Mobile lead.** App shell, offline DB, sync client, voice UI, performance.
- **B: Backend and AI lead.** API, sync, RAG, eligibility, AI gateway, voice proxy, evals.
- **C: Content, translation, UX and QA lead.** Content authoring, audio, Try-it, field tests, teacher dashboard UX.
- With 4 or 5 people: split teacher web dashboard and community module builder to a fourth person; add a fifth for content verification and partner data.

### 17.2 Phase 0: spike and decisions (first 2 to 3 days)
Goal: kill technical risk before building.
1. Benchmark RN/Hermes on the real 3 GB Android 12 phone: cold start, memory with a list screen, audio playback, SQLite query time. Apply the gate in Section 10.
2. Voice providers: get Bhashini access and a Sarvam free-credit key. Test English and the demo mother tongue (ASR and TTS) on 20 real utterances each, and measure latency on throttled 3G. Choose primary and fallback.
3. On-device speech: check English offline recognition and TTS voice on the phone, and mother-tongue offline TTS. Record results. Do not promise offline mother-tongue speech input.
4. LLM selection: run the 40-prompt eval (English and the mother tongue) on the free options in 8.3. Record licence, free-tier limits and data terms.
5. Free stack check: sign up for each service in 11.8 and record its limits and the date.
6. Language pack pipeline: build one pack end to end (translate, review, audio, download, switch) before building more features.
7. Lock decisions: default English, demo mother tongue (Tamil), state context, board and chapter, 6 career families for Try-it, names of 30 careers.
8. Set up repo, CI, content validators, Docker Compose skeleton.
Exit criteria: written results of steps 1 to 6 in `/docs/spike-results.md`.

### 17.3 Phase 1: foundation and content engine
- Navigation, language packs, profile and consent screens (local), local DB schemas, content compiler, sync skeleton, voice proxy skeleton.
- Content: 30 careers drafted, first 20 opportunity records verified.
Exit: install in airplane mode, choose language, create a profile, view 3 hardcoded career cards with audio.

### 17.4 Phase 2: Discover and Learn loop
- Guided conversation, career matching and diversity, Try-it (6 activities), pathway view, maths chapter loop with misconception feedback, mastery, revise mode basics.
Exit: acceptance tests 1 to 3 pass on device.

### 17.5 Phase 3: Opportunity and grounded AI
- Eligibility engine, checklist, reminders, RAG Q&A with citations, AI explanations, T1 pre-generated content, distress flow, evals in CI.
Exit: acceptance tests 6, 7, 15, 16 pass; eval targets in 8.6 met.

### 17.6 Phase 4: Facilitator and community
- Class creation and join, sync of attempts, heatmap, talent flags, recommendations, "Stuck?" flow, module builder (basic), class browse and free enrolment, moderation basics.
Exit: acceptance tests 9 to 12 pass; two real teachers use the dashboard.

### 17.7 Phase 5: Connect, money, polish
- Partner portal and listings, Door Card, paid enrolment in test mode, sponsor seat flow, teacher earnings dashboard, guardian summary, performance tuning, field test fixes, open-source docs, API docs.
Exit: all P0 acceptance tests pass; performance budget measured and recorded.

### 17.8 Cut line if time is short (order of removal)
1. Door Card, guardian weekly summary
2. Paid enrolment (keep a labelled mock screen)
3. Peer tutor class, cohort class
4. AI module drafting (keep manual builder)
5. Partner portal (keep API and one seeded listing)
6. Group session mode
Never cut: offline learn loop, eligibility engine with sources, voice with fallbacks, teacher heatmap, "Stuck?" flow, sync, performance budget measurements.

### 17.9 Definition of done for any feature
- Works offline where specified, saves state on every step.
- Has audio and icon path where it is on the core path.
- Has a unit test and an acceptance test.
- Edge cases from this PRD tested.
- Does not exceed performance budget on the baseline phone.
- Has a content or documentation entry in `/docs` if it is extendable.

---

## 18. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Content takes longer than code | App feels empty | Start content in Phase 0, set owner, daily count targets, cut family count before cutting quality |
| Bhashini access, latency or production terms | Voice demo fails, or cannot go to production | Phase 0 test, pre-generated audio, constrained matching, Sarvam fallback, tap fallback, production agreement before scale |
| Free tiers throttle or change terms | Demo breaks on stage | Adapters for every service, caching, pre-generated content, local laptop backup, limits recorded in Phase 0 |
| Language pack download fails for students who cannot read English | Student locked out of their language | Bundled pilot build, school Wi-Fi download day, spoken greetings, resumable downloads |
| LLM quality in Indian languages | Weak free conversation | Guided mode is primary, free mode is bonus; model eval; cached outputs |
| RN performance on 3 GB | Slow or crashes | Phase 0 gate, native fallback for hot screens |
| Scope too large | Nothing finished | Phases with exit criteria, cut line |
| Eligibility rules wrong | Harm to students | Two-person verification, "potentially eligible" wording, official link, dates |
| Child safety incident in community | Severe | No private adult-minor channels, moderation, probation, report flow |
| Legal compliance (DPDP) | Block or penalty | Consent by design, legal review, minimal data |
| Payment complexity | Time sink | Test-mode only for the prototype, labelled clearly |
| Teachers do not adopt | No distribution | Heatmap saves time, group session mode, school-led pilot, simple onboarding |
| Cost per student too high | Not scalable | Pre-generation, caching, caps, cost measurement |
| Stale data erodes trust | Loss of credibility | last_verified_at everywhere, refresh jobs, report button |
| Team burnout | Quality drops | Fix scope early, protect testing time |

---

## 19. Assumptions and open decisions (decide in Phase 0)

1. Language: English default, one demo mother tongue (Tamil suggested). Confirm that team members can review the translation and audio.
2. Board and chapter: Tamil Nadu State Board or CBSE for Class 10; which maths chapter. Suggestion: one with clear misconceptions and numeric answers, for example quadratic equations or linear equations.
3. Which 6 career families get Try-it activities.
4. Mobile framework: RN versus native for hot screens (gate in Section 10).
5. LLM: open-weight versus proprietary for the demo (Section 8.3).
6. Consent method for the prototype: school-assisted as primary, token-based verification for the open marketplace as P1/P2. Check the final Rule 10 text with a lawyer.
7. Payments: mock screen or gateway test mode.
8. Which real partners (school, NGO, teacher) will pilot or provide feedback during the hackathon.
9. Hackathon duration and demo format, which decides how much of Phase 5 is realistic.
10. Brand name.

---

## Appendix A: Profile JSON (shared by guided and free mode)

Fields:
- `language`: language code, default "en"
- `class`: 9 to 12 or "college"
- `interests`: list of tags (for example "fixing_things", "farming", "drawing", "helping_people", "numbers", "talking", "animals")
- `skills_claimed`: list of tags with level (low, medium, high)
- `skills_observed`: from Try-it and learning
- `goals`: free text plus mapped goal tags
- `constraints`: `can_study_years` (number), `can_relocate` (yes/no/maybe), `needs_income_in_years` (number), `family_expectation` (tags)
- `three_signals`: `interest` (map), `readiness` (map), `support_needed` (list)
- `confidence`: low, medium, high per field
- `last_updated_by`: guided, free, edit

## Appendix B: Misconception example (maths)

Question: Solve x squared minus 5x plus 6 equals 0.
Options and tags:
- 2 and 3: correct.
- Minus 2 and minus 3: tag `SIGN_OF_ROOTS` (took factors of the constant with the wrong sign for roots; these are roots of x squared plus 5x plus 6). Feedback: show the factor form (x - 2)(x - 3) and test x = 2.
- 5 and 6: tag `COEFFICIENT_AS_ROOT` (read the coefficients as the answers). Feedback: substitute x = 5 and see it does not give 0.
- 1 and 6: tag `FACTOR_PAIR_SUM_MISMATCH` (found factors of 6 but did not check the sum). Feedback: check which pair of factors adds to 5.
Each tag has English feedback text first, then translations, a different worked example, an audio file, and a follow-up question that tests the same idea with new numbers.

## Appendix C: Eligibility rule example (placeholder scheme)

Record `example_scheme_001`:
- `valid_from`: 2026-04-01, `valid_to`: 2027-03-31
- `conditions`: class in [9, 10], state in [TN], school_type = government, family_income_per_year less than or equal to a value taken from the official page, social_category in a list taken from the official page
- `documents`: income certificate, community certificate, bank account, school certificate
- `apply_url`, `source_url`, `last_verified_at`, `verified_by`
Engine output for a profile with unknown income: `status: need_more_info`, `missing: [family_income_band]`, `explanation_key: ask_income_with_guardian`.
(Values in a real record must come from the official source, not from this example.)

## Appendix D: Module builder AI draft contract

Input: teacher transcript (English or a supported mother tongue), concept tags, class level.
Output (JSON): `lesson_text`, `key_points` (3 to 5), `quiz` (5 questions with options, correct, optional misconception tags), `warnings` (for example "possible factual claim to check").
Rules: use only what the teacher said; do not add facts; mark every field as AI draft until the teacher approves; strip personal data.

## Appendix E: Glossary
- **Guided mode:** scripted conversation with fixed prompts, works offline.
- **Free mode:** LLM conversation, needs network.
- **T0 to T3:** AI tiers in Section 8.
- **Op / outbox:** a recorded user action waiting to sync.
- **Door Card:** student-owned shareable skills and endorsements card.
- **Try-it:** short activity used as a signal of interest.
- **Misconception tag:** label on a wrong option that points to a likely reasoning error.
