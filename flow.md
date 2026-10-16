# Function & Data Flow Log (`flow.md`)

This document is a dynamically maintained living log of component-level and function-level data flows across the Vazhi platform.
For every function or component, it tracks: **Name & Purpose**, **Connected To**, and **Required Inputs & State**.

---

## 1. Onboarding & Language Pack Selection

### `selectLanguagePack(languageCode: string)`
* **Name & Purpose**: Selects student's preferred language, triggers background pack download if not cached, and switches UI/audio contexts.
* **Connected To**: `downloadLanguagePack()`, `verifyPackChecksum()`, `mountLanguagePack()`, `i18nContext`, `audioPlayer`.
* **Required Inputs & State**:
  * Inputs: `languageCode` (e.g. `'en'`, `'ta'`).
  * State: Current device storage free space, existing installed packs list, network connectivity status (`ONLINE`, `OFFLINE`).

### `downloadLanguagePack(packManifest: LanguagePackManifest)`
* **Name & Purpose**: Resumable HTTP Range download of font subsets, UI strings, Opus audio clips, and synonym dictionaries.
* **Connected To**: Content CDN / Server `/v1/content/packs/{id}`, SQLite `content.db`, Local File System (`/audio/pack_{code}/`).
* **Required Inputs & State**:
  * Inputs: `packManifest` (`{ id, version, checksum, totalSizeBytes, downloadUrl }`).
  * State: Local download offset in bytes (for resume), available disk quota (> 15 MB).

---

## 2. Multi-Profile & Keystore Authentication

### `switchStudentProfile(profileId: string, enteredPin?: string)`
* **Name & Purpose**: Switches active session between student profiles on a shared low-end Android phone with isolation.
* **Connected To**: `AndroidKeystoreAdapter`, `loadUserProfile()`, `userSessionContext`, `autoLockTimer`.
* **Required Inputs & State**:
  * Inputs: `profileId` (UUID/ULID), `enteredPin` (optional 4-digit string).
  * State: Profile record from `user.db` (`pin_hash`, `encrypted_dek`, `avatar`, `consent_state`).

### `decryptSensitiveFields(encryptedBlob: EncryptedData, profileId: string)`
* **Name & Purpose**: Decrypts restricted personal attributes (family income, caste/category, disability status) locally using hardware-backed keystore.
* **Connected To**: `AndroidKeystoreAdapter`, `checkEligibility()`, `ProfileSettingsScreen`.
* **Required Inputs & State**:
  * Inputs: `encryptedBlob` (`{ ciphertext, iv, authTag }`), `profileId`.
  * State: Hardware Keystore master key handle; user session authenticated.

---

## 3. Discover: Guided Conversation & Profile Builder

### `runGuidedStateMachine(currentPromptIndex: number, userResponse: UserResponse)`
* **Name & Purpose**: Executes deterministic 5–8 step offline onboarding interview capturing interests, skills, constraints, and family aspirations.
* **Connected To**: `renderPromptAudioAndIcons()`, `matchSpeechOrTap()`, `saveProfileSignal()`, `calculateCareerMatches()`.
* **Required Inputs & State**:
  * Inputs: `currentPromptIndex` (0 to 7), `userResponse` (`{ optionId?: string, rawTranscript?: string, confidence?: number }`).
  * State: Temporary session profile accumulator (`interests[]`, `skills[]`, `constraints{}`, `goals[]`).

### `matchSpeechOrTap(audioBuffer: ArrayBuffer | null, tapOptionId: string | null, promptId: string)`
* **Name & Purpose**: Resolves student's response by priority: tap option if selected, else VAD-trimmed speech fuzzy-matched against pack synonym tables; triggers read-back confirmation if confidence < 0.85.
* **Connected To**: `synonymMatcher()`, `ttsAudioPlayer()`, `voiceProxyClient`.
* **Required Inputs & State**:
  * Inputs: `audioBuffer` (16kHz mono Opus), `tapOptionId` (nullable string), `promptId` (string).
  * State: Installed language synonym mapping dictionary for `promptId`.

---

## 4. Career Matching & Diversity Re-Ranking

### `scoreCareerMatches(studentProfile: StudentProfile, careerCatalog: Career[])`
* **Name & Purpose**: Computes weighted match score for each career in `content.db` based on deterministic profile attributes and Try-it revealed preferences.
* **Connected To**: `applyDiversityReRanking()`, `SQLite content.db`, `SQLite user.db`.
* **Required Inputs & State**:
  * Inputs: `studentProfile` (`interests`, `skills_claimed`, `constraints`, `tryit_reactions`), `careerCatalog` (`weights`: interest=0.35, tryit=0.20, skill=0.15, constraints=0.20, aspiration=0.10).
  * State: Stored weight configuration vector.

### `applyDiversityReRanking(scoredCareers: ScoredCareer[])`
* **Name & Purpose**: Enforces mandatory career diversification rules ensuring the top 3–5 recommendations span diverse horizons.
* **Connected To**: `scoreCareerMatches()`, `renderCareerCards()`.
* **Required Inputs & State**:
  * Inputs: `scoredCareers` (sorted array descending by raw score).
  * Required Slots:
    * Slot 1: Highest overall score.
    * Slot 2: Highest scoring **vocational** career (`is_vocational: true`).
    * Slot 3: Highest scoring **non-STEM** career (`is_stem: false`).
    * Slot 4: Best **earn-sooner / stipend** path (`has_stipend: true` or `time_to_income <= 2`).
    * Slot 5: Top "stretch" aspirational career.

---

## 5. Try-It Micro-Simulation Signals

### `recordTryItReaction(activityId: string, reaction: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE', performanceMetrics: TryItScore)`
* **Name & Purpose**: Captures revealed preference enjoyment signal from a 2–3 minute career micro-activity and updates career matching weights.
* **Connected To**: `appendUserEvent()`, `scoreCareerMatches()`, `SQLite user.db (tryit_signals)`.
* **Required Inputs & State**:
  * Inputs: `activityId` (e.g. `'tailor_pattern_01'`, `'electrician_switch_01'`), `reaction` (emoji tap 😀=POSITIVE, 😐=NEUTRAL, 😞=NEGATIVE), `performanceMetrics` (`{ score, timeTakenSeconds }`).
  * State: Current `activeProfileId`.

---

## 6. Learn: Misconception-Aware Feedback Loop

```mermaid
graph TD
    A[Student Selects Option] --> B{Is Option Correct?}
    B -- Yes --> C[Play Success Audio & Increment Mastery]
    B -- No --> D[Lookup Misconception Tag from question_options]
    D --> E[Play Targeted Misconception Audio & Worked Example]
    E --> F[Present Similar Variant Question]
    F --> G[Re-evaluate Answer & Update Recency-Weighted Mastery]
    G --> H[Append Attempt to user.db outbox]
```

### `evaluateOptionSelection(questionId: string, selectedOptionId: string)`
* **Name & Purpose**: Immediately evaluates answer offline (< 500ms). If wrong, retrieves misconception ID, pre-written diagnostic audio, and alternative worked example.
* **Connected To**: `SQLite content.db (option_misconceptions)`, `updateConceptMastery()`, `ttsAudioPlayer()`.
* **Required Inputs & State**:
  * Inputs: `questionId` (permanent string), `selectedOptionId` (string).
  * State: Offline SQLite read connection to `content.db`.

### `updateConceptMastery(conceptId: string, isCorrect: boolean, isHintUsed: boolean)`
* **Name & Purpose**: Computes derived recency-weighted mastery score (0 to 100) using append-only attempt logs. Marks mastered when 2 consecutive correct answers without hints are logged.
* **Connected To**: `SQLite user.db (attempts, mastery)`, `checkHeatmapStatus()`, `checkTalentFlags()`.
* **Required Inputs & State**:
  * Inputs: `conceptId`, `isCorrect` (boolean), `isHintUsed` (boolean).
  * State: Historical attempt array for `(profileId, conceptId)` ordered by `created_at DESC`.

---

## 7. Opportunity: 3-Valued Deterministic Eligibility Engine

### `evaluateEligibility(schemeRules: EligibilityRuleJSON, userAttributes: UserAttributes)`
* **Name & Purpose**: Evaluates scheme or scholarship requirements using three-valued logic (`TRUE`, `FALSE`, `UNKNOWN`).
* **Connected To**: `decryptSensitiveFields()`, `renderEligibilityBadge()`, `generateEligibilityExplanation()`.
* **Required Inputs & State**:
  * Inputs: `schemeRules` (`{ min_class, max_class, states[], max_income, categories[], min_marks, gender }`), `userAttributes` (`{ class, state, income_band, category, gender }`).
  * Decision Logic:
    * Any condition == `FALSE` $\rightarrow$ `NOT_ELIGIBLE`
    * No condition == `FALSE` AND any condition == `UNKNOWN` $\rightarrow$ `NEED_MORE_INFO` (returns array of missing fields to prompt)
    * All conditions == `TRUE` $\rightarrow$ `POTENTIALLY_ELIGIBLE`

---

## 8. In-Lesson "Stuck?" 4-Tier Help Escalation

### `triggerStuckHelp(currentConceptId: string, questionContext: QuestionContext)`
* **Name & Purpose**: Orchestrates non-blocking multi-tier assistance when a student struggles on a learning concept.
* **Connected To**: `loadAlternativeExplanation()`, `recordVoiceDoubt()`, `searchConceptModules()`, `callGroundedAI()`.
* **Required Inputs & State**:
  * Inputs: `currentConceptId`, `questionContext` (`{ questionId, wrongAttemptsCount, lastSelectedOption }`).
  * State: Connectivity state (`ONLINE` / `OFFLINE`), Student class membership.
  * Tier Flow:
    1. **Tier 1 (Offline)**: Load alternate pre-written audio explanation from `content.db`.
    2. **Tier 2 (Class-Scoped)**: Record 20s voice doubt directed to class teacher / peer tutor outbox.
    3. **Tier 3 (Community)**: Query ranked community modules matching `conceptId` and student language.
    4. **Tier 4 (Online AI)**: Grounded LLM query strictly constrained to concept text and misconception tags.

---

## 9. Voice Proxy & Audio Pipeline

### `synthesizeSpeech(text: string, languageCode: string, cacheHash: string)`
* **Name & Purpose**: 4-layer TTS pipeline delivering audio with offline resilience and minimal server costs.
* **Connected To**: Local Pre-generated Audio Cache, Voice Proxy (`/v1/voice/tts`), Android TTS Engine.
* **Required Inputs & State**:
  * Inputs: `text` (string), `languageCode` (`'en'`, `'ta'`), `cacheHash` (SHA-256 of text+lang).
  * State: Local file existence check `/audio/cache/{cacheHash}.opus`.
  * Fallback Order:
    1. Check local pre-generated file in language pack.
    2. If online and not found, call `/v1/voice/tts` (Bhashini $\rightarrow$ Sarvam) and cache locally.
    3. If offline or proxy fails (4s timeout), call Android System TTS.
    4. If no voice pack installed, render text-only with speaker disabled icon.

---

## 10. Idempotent Offline Sync Engine

### `enqueueOperation(opType: OperationType, payload: Record<string, any>)`
* **Name & Purpose**: Appends user action to local outbox in `user.db` with a ULID and local sequence number.
* **Connected To**: `triggerOpportunisticSync()`, `SQLite user.db (outbox)`.
* **Required Inputs & State**:
  * Inputs: `opType` (`'RECORD_ATTEMPT'`, `'SAVE_PROFILE'`, `'SAVE_CHECKLIST'`, `'RECORD_TRYIT'`, `'SUBMIT_DOUBT'`), `payload`.
  * State: Active `profileId`, `deviceId`, auto-incrementing `local_seq`.

### `processSyncBatch(batch: OutboxOp[])`
* **Name & Purpose**: Sends up to 50 operations via gzip POST `/v1/sync`; handles server acks, hybrid logical clock offsets, and idempotent application.
* **Connected To**: Backend Sync Gateway (`/v1/sync`), `user.db (outbox, mastery)`, `syncStatusContext`.
* **Required Inputs & State**:
  * Inputs: `batch` (Array of unacknowledged operations).
  * Server Response: `{ acked_op_ids: string[], server_time: ISOString, delta_manifest?: ContentManifest }`.
  * Post-Processing: Delete acked ops from outbox; adjust device time offset if clock skew > 24 hours.

---

## 11. Teacher Heatmap & Talent Spotting Computation

### `computeClassHeatmap(classId: string)`
* **Name & Purpose**: Aggregates all synced student attempts for a class into a 2D matrix (concepts $\times$ mastery bands) with pattern + colour + number encodings.
* **Connected To**: `TeacherDashboardScreen`, Backend `/v1/classes/{id}/heatmap`, `TalentRuleEngine`.
* **Required Inputs & State**:
  * Inputs: `classId` (UUID).
  * State: Synced attempts and mastery records of all students in class where consent allows sharing.

### `evaluateTalentFlags(studentId: string, classId: string)`
* **Name & Purpose**: Applies transparent rules to highlight emerging student strengths for teacher endorsement.
* **Connected To**: `computeClassHeatmap()`, `recommendStudent()`, `TeacherAlertsList`.
* **Required Inputs & State**:
  * Rules Evaluated:
    * `GROWTH_SURGE`: Mastery increased by $\ge 30$ points within 21 days.
    * `TOP_CONCEPT_MASTERY`: Top 10% in specific concept tag.
    * `PRACTICAL_APTITUDE`: Completed Try-it with `reaction == POSITIVE` and high score.
    * `PEER_HELPER`: Answered $\ge 3$ doubts with accepted student feedback.

---

## 12. Guardian Consent Gatekeeper

### `validateConsentBeforeSync(profileId: string, op: OutboxOp)`
* **Name & Purpose**: Prevents transmission of any personal data for under-18 students to backend servers until verifiable consent is recorded.
* **Connected To**: `processSyncBatch()`, `SQLite user.db (consent)`.
* **Required Inputs & State**:
  * Inputs: `profileId`, `op` (`opType`, `payload`).
  * State: Consent record (`verified_at != null`, `withdrawn_at == null`, `scope[]`).
  * Behavior: If under 18 and unverified, drops or holds operations in local guest outbox; never sends PII or profile fields to remote server.

---

## 13. Student-Owned Door Card & Open Badges JSON Export

### `generateDoorCardToken(profileId: string, privacyFlags: PrivacySettings)`
* **Name & Purpose**: Generates a tamper-evident, cryptographically signed token and Open Badges v2.0 JSON document for verified student competencies.
* **Connected To**: `DoorCardScreen`, Backend `/v1/doorcard/{token}`, `OpenBadgesValidator`.
* **Required Inputs & State**:
  * Inputs: `profileId`, `privacyFlags` (`{ hide_income: boolean, hide_caste: boolean, hide_phone: boolean }`).
  * State: Verified concept masteries, Try-It revealed aptitude scores, Teacher endorsement stamp with school UDISE code.
  * Output: QR payload + shareable URL `https://vazhi.org/doorcard/{token}` with 30-day expiry.

---

## 14. Teacher Mobile Module Builder & AI Speech-to-Quiz Drafter

### `draftModuleQuizFromAudio(audioOpusPath: string, conceptTag: string)`
* **Name & Purpose**: Transcribes teacher audio recording via STT proxy and uses Socratic LLM prompting to automatically draft 3–5 diagnostic questions with misconception options.
* **Connected To**: Voice Proxy (`/v1/voice/stt`), Backend AI Gateway (`/v1/ai/draft-module`), Module Authoring Screen.
* **Required Inputs & State**:
  * Inputs: `audioOpusPath`, `conceptTag` (e.g. `'quad_factorisation'`, `'electrical_repair'`).
  * Outputs: Array of question objects containing `prompt_text`, `correct_option`, `misconception_distractors[]`, and copyright attestation.

---

## 15. Safety, Moderation & Distress Safeguards

### `evaluateContentSafety(rawText: string, audioBlob?: string)`
* **Name & Purpose**: Scans incoming text and transcripts against PII regexes (phone, Aadhaar) and self-harm/abuse distress keywords.
* **Connected To**: Moderation Queue (`/v1/admin/moderation`), Distress Interceptor, Community Router.
* **Required Inputs & State**:
  * Inputs: `rawText`, optional `audioBlob`.
  * Behavior:
    * If phone/Aadhaar detected $\rightarrow$ redact with `[PHONE_REDACTED]` or `[AADHAAR_REDACTED]`.
    * If distress keywords detected $\rightarrow$ instantly display high-priority emergency helpline banner (Childline 1098 & Tele-MANAS 14416).

---

## 16. Test-Mode Payments & NGO Sponsor Seats Ledger

### `claimSponsorSeat(studentId: string, moduleId: string)`
* **Name & Purpose**: Allocates pre-funded CSR/NGO sponsored seat to low-income student with zero platform markup.
* **Connected To**: Backend Payment Router (`/v1/payments/sponsor-seat`), Local SQLite `user.db (enrolments)`.
* **Required Inputs & State**:
  * Inputs: `studentId`, `moduleId`.
  * State: Available quota from verified CSR partner pool; student verified as government/aided school student.


---

## Update: PRD-aligned app flows (app/src)

### `speak(text, id)` (`voice.ts`)
Reads English text aloud in `useStore.lang`. English: device TTS (with pronunciation dictionary). Other: cache or bundled Tamil, else online translation (4 s timeout, cached), then device TTS `xx-IN`; on any failure English plays and a toast says why. `speakGreeting()` speaks the language's own greeting offline so a student can choose by ear.

### `installPack(code)` (`packs.ts`)
Translates every speakable string (lessons, questions, feedback, career guardian text, try-it prompts, class lessons) once, stores in `tcache`, marks the pack installed. Audio then works offline.

### Guided talk (`Discover.tsx`, `talk.ts`)
`PROMPTS[0..6]` -> picks saved on each tap in `PData.talk` (resumable) -> `Review` builds `Signals` -> `rankCareers()` -> cards with reasons. Free text runs `detectDistress()` first and is never stored if it fires.

### Consent-gated sync (`sync.ts`)
`syncBlocked(profile)` = withdrawn, or under 18 without verified consent. `syncNow()` posts up to 50 outbox ops to `/v1/sync`; failure shows "Saved on your phone". No server is running in this build, so nothing has synced.

### Classes (`Classes.tsx`, `Teacher.tsx`)
Teacher creates a class (6-char code). A student profile joins with the code. Teacher taps "Guardian form received" -> `profile.consent = verified` with teacher id and time. Only consented students appear in the heatmap, misconception list, flags and recommendations. Recommendations reach the student's Home, where they accept or decline.

### `rankCareers()` fix
Diversity slots used object identity, so one career could fill all 5 slots; now de-duplicated by `career.id`.
