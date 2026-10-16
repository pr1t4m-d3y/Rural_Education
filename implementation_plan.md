# Implementation Plan: Vazhi Platform

> **Project**: Vazhi (Learning-to-Livelihood Companion for Rural India)  
> **Source Document**: [PRD.md](file:///Users/deypr/Desktop/Projects/Rural_Education/PRD.md)  
> **Baseline Hardware**: 3 GB RAM, Android 12 (API 31), intermittent 2G/3G connectivity  
> **Core Operating Loop**: **Talk → Try → Learn → Apply → Earn → Teach**  
> **Living Logs**: [feature.md](file:///Users/deypr/Desktop/Projects/Rural_Education/feature.md) & [flow.md](file:///Users/deypr/Desktop/Projects/Rural_Education/flow.md)

---

## 1. Architectural Blueprint & Repository Structure

To ensure modularity, high performance on low-end devices, and adherence to open-source standards, the workspace is structured into specialized packages:

```
Rural_Education/
├── app/                  # Mobile App (React Native / Expo with Hermes)
│   ├── src/
│   │   ├── db/           # Dual SQLite: content.db (read-only) + user.db (WAL)
│   │   ├── voice/        # 4-layer TTS & STT client, Opus recorder, VAD
│   │   ├── engine/       # Career matcher, eligibility engine, misconception evaluator
│   │   ├── screens/      # Onboarding, Discover, Learn, Opportunities, Classes, Me
│   │   ├── components/   # Low-literacy UI primitives (≥48dp tap targets, audio-first)
│   │   └── sync/         # Outbox queue, ULID generator, conflict resolver
│   └── assets/           # Bundled base English pack, fallback audio, icons
├── api/                  # Backend API Gateway (FastAPI, Python 3.11)
│   ├── app/
│   │   ├── routers/      # /v1/auth, /v1/sync, /v1/voice, /v1/ai, /v1/classes, etc.
│   │   ├── services/     # Idempotent sync service, consent validator, RAG engine
│   │   ├── models/       # SQLAlchemy / SQLModel schemas (Postgres + pgvector)
│   │   └── core/         # RBAC, audit logger, hybrid logical clock
│   └── tests/            # Sync idempotency, authorization, truth-table tests
├── web/                  # Teacher Dashboard & Partner Portal PWA (React + Vite)
│   ├── src/
│   │   ├── components/   # Accessible heatmap (pattern + color + numbers), module builder
│   │   └── pages/        # Class roster, talent recommendations, Door Card viewer
├── content/              # Declarative Data Engine & Content Store
│   ├── careers/          # 30 verified careers (YAML/JSON)
│   ├── opportunities/    # 45 scholarships, schemes, apprenticeships
│   ├── curriculum/       # Class 10 Maths (Quadratic Equations): 8 concepts, 40 questions
│   ├── tryit/            # 6 career family micro-simulations
│   ├── locales/          # Language packs: en (bundled), ta (downloadable pack)
│   └── compiler/         # CI validator, SQLite compiler, pack bundler & signer
└── docs/                 # Spike notes, OpenAPI specifications, architecture guides
```

---

## 2. Phase-by-Phase Implementation Roadmap

```mermaid
graph LR
    P0[Phase 0: Spikes & Data Engine] --> P1[Phase 1: Foundation & Voice]
    P1 --> P2[Phase 2: Discover & Learn Loop]
    P2 --> P3[Phase 3: Opportunity & Grounded AI]
    P3 --> P4[Phase 4: Facilitator & Community]
    P4 --> P5[Phase 5: Connect, Door Card & Verification]
```

### Phase 0: Project Scaffolding & Content Engine Spike
* **Objective**: Establish the repository, schemas, CI validation pipelines, and seed datasets.
* **Key Tasks**:
  1. Initialize `/content` schema models (Careers, Schemes, Questions, Misconceptions, Language Packs) with Pydantic/Zod validators.
  2. Implement SQLite compiler script converting YAML content into indexed `content.db` with FTS5 search tables.
  3. Author the seed dataset:
     - 30 diverse careers (vocational, non-STEM, technical, agricultural).
     - 45 verified opportunities and scholarships with exact source URLs.
     - Class 10 Maths chapter (Quadratic Equations: 8 concepts, 40 questions with misconception tags & alternative feedback).
     - 6 Try-it simulation specifications.
  4. Scaffold FastAPI backend with OpenAPI schema generation.
* **Exit Gate**: Content compiler passes 100% schema validation, produces verified `content.db`, and generates initial pack manifests.

---

### Phase 1: Core Foundation, Offline Storage & Voice Layer
* **Target Features**: `F1`, `F2`, `F3`, `F5`, `F6`, `F7`, `F39`, `INF1`, `INF2`
* **Key Tasks**:
  1. **Dual-SQLite Engine**:
     - `content.db`: read-only pre-compiled catalog with FTS5.
     - `user.db`: read-write WAL mode storing `profiles`, `attempts`, `mastery`, `consent`, `tryit_signals`, and `outbox`.
  2. **Multi-Profile System (`F2`)**:
     - Profile switcher with animal/object avatars, optional 4-digit PIN, Keystore-backed AES encryption for sensitive fields.
  3. **Verifiable Consent Engine (`F3`)**:
     - Local guest mode; audit logging for school-assisted guardian consent; consent gate on server sync.
  4. **4-Tier Voice Output & Input (`F5`, `F6`, `F7`)**:
     - Layer 1: Pre-generated Opus audio from language pack.
     - Layer 2: Voice proxy client calling Bhashini/Sarvam with local SHA-256 hash caching.
     - Layer 3: Android on-device TTS/STT with offline voice models.
     - Layer 4: High-contrast visual text fallback.
     - Push-to-talk with silence trimming and synonym fuzzy matcher.
  5. **Low-Literacy UI Primitive System (`F39`)**:
     - Custom design tokens: 48dp+ tap targets, high contrast, audio prompt triggers, maximum 5 actions per screen.
* **Exit Gate**: Install app in airplane mode; completes language selection and profile setup in under 15 seconds with audio prompts.

---

### Phase 2: Discover & Learn Core Loop (Fully Offline)
* **Target Features**: `F8`, `F9`, `F10`, `F11`, `F12`, `F13`, `F14`, `F37`
* **Key Tasks**:
  1. **Guided Conversation State Machine (`F8`)**:
     - Deterministic 5–8 step audio/icon conversation building Appendix A profile JSON offline in < 2 minutes.
  2. **Career Matcher & Diversity Re-ranking (`F9`, `F37`)**:
     - Weighted scoring algorithm (Interest 0.35, Try-it 0.20, Skill 0.15, Constraints 0.20, Aspiration 0.10).
     - Diversity filter ensuring minimum 1 vocational, 1 non-STEM, 1 earn-sooner/stipend, and 1 stretch option.
     - Career card UI displaying cost, years to first income, stipend options, and parent audio button.
  3. **Try-It Micro-Simulations (`F10`)**:
     - Interactive 2–3 minute activities for 6 career families; captures revealed preference reaction (😀 😐 😞).
  4. **Misconception-Aware Learn Loop (`F13`, `F14`)**:
     - Interactive question loop for Quadratic Equations.
     - Wrong answer diagnostic lookup mapping to misconception tag, targeted feedback, and worked example.
     - Recency-weighted mastery tracker (mastery reached after 2 consecutive correct answers without hints).
     - Prerequisite-ordered Revise Mode (`F14`).
* **Exit Gate**: Acceptance Tests 1, 2, and 3 pass in airplane mode; feedback renders in < 500ms; mastery persists across app restart.

---

### Phase 3: Opportunity Engine & Grounded AI Service
* **Target Features**: `F16`, `F17`, `F18`, `F19`, `F38`, `INF3`
* **Key Tasks**:
  1. **Deterministic 3-Valued Eligibility Engine (`F17`)**:
     - Evaluates conditions using three-valued logic (`POTENTIALLY_ELIGIBLE`, `NOT_ELIGIBLE`, `NEED_MORE_INFO`).
     - Safe handling of missing sensitive inputs without blocking user.
  2. **Checklist & Deadline Reminders (`F18`, `F19`)**:
     - Offline document checklist, certificate acquisition instructions, server-time skew correction.
  3. **Guardian Voice Card (`F38`)**:
     - 60-second localized audio card detailing career training costs and available government subsidies.
  4. **Grounded AI Adapter & RAG Gateway (`INF3`)**:
     - FastAPI `/v1/ai/ask` and `/v1/ai/converse` endpoints with pgvector semantic search.
     - PII scrubber and prompt injection delimiters.
     - Distress keyword detector (Childline 1098 / Tele-MANAS 14416 trigger).
* **Exit Gate**: 40 eligibility truth-table tests pass 100%; AI answers strictly cite verified database records without hallucination.

---

### Phase 4: Facilitator Mode & Community Classes
* **Target Features**: `F21`, `F22`, `F23`, `F24`, `F25`, `F29`, `F30`, `F31`, `F33`
* **Key Tasks**:
  1. **In-Lesson "Stuck?" Help Flow (`F21`)**:
     - 4-stage escalation: 1) Alternate offline explanation, 2) Voice doubt to teacher/peers, 3) Concept-matched community module, 4) Grounded AI explanation.
  2. **Class Code & Roster Management (`F29`, `F33`)**:
     - 6-character class code & QR join; offline cached student roster.
  3. **Teacher Diagnostic Heatmap & Talent Spotting (`F30`, `F31`)**:
     - Web PWA dashboard visualizing concept vs student mastery matrix using pattern + color + numbers.
     - Transparent rule-based talent flags (+30 mastery gain, top 10% concept speed, Try-it enthusiasm).
  4. **Teacher Mobile Module Builder (`F24`, `F25`)**:
     - Audio lesson recorder (up to 3 min Opus), quiz builder, automated safety moderation check.
* **Exit Gate**: Class attempts sync to teacher dashboard; heatmap renders correctly; student can escalate doubt from lesson screen.

---

### Phase 5: Connect, Door Card, Verification & Polish
* **Target Features**: `F26`, `F27`, `F28`, `F34`, `F35`, `F36`
* **Key Tasks**:
  1. **Student-Owned Door Card (`F36`, `F27`)**:
     - Verifiable skills credential and Open Badges compliant JSON export with expiring tokenized share links.
  2. **Partner Onboarding & Moderated Mentorship (`F34`, `F35`)**:
     - Schema.org compliant opportunity listings; strictly teacher-moderated mentor Q&A channels.
  3. **Test-Mode Payments & Earnings (`F26`, `F28`)**:
     - Guardian UPI mock approval flow; 15% platform fee ledger; teacher earnings summary.
  4. **Chaos Testing & 3 GB Android 12 Benchmark**:
     - Automated test scripts simulating sudden network loss during sync, process death during quiz, cold start < 3s, memory < 250MB.
* **Exit Gate**: All 16 P0 acceptance tests pass; performance budget verified; complete documentation in `/docs`.

---

## 3. Strict Living Documentation Rules

To ensure documentation remains an exact mirror of the code throughout development:

1. **`feature.md` Updates**:
   - Every time a feature is coded or changed, update its status (`Active`, `Changed`, `Deprecated`) and document its dependencies and exact functionality.
2. **`flow.md` Updates**:
   - Every function and component created must be logged with:
     * **Name & Purpose**
     * **Connected To** (APIs, DB tables, sibling components)
     * **Required Inputs & State** (parameters, data structures, context requirements)
3. **Synchronization Trigger**:
   - Any write, edit, refactor, or deletion in code requires an immediate paired update in `feature.md` and `flow.md` before concluding the interaction.
