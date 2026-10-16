# Vazhi · learning to livelihood for rural India

> Every rural student should know what they are good at, how to build it, how to earn from it, and who can open a door for them.

Vazhi ("path" in Tamil) is an English-first, voice-first, offline-first Android app, plus an open server (the **Vazhi Hub**) and a web portal for teachers, partners and sponsors.

**Talk → Try → Learn → Apply → Earn → Teach.** Everything on screen is English. The student chooses the language they *hear* (8 languages) and can answer by voice or by tap.

---

## 1. What you get

| Part | Folder | What it is |
|---|---|---|
| Student and teacher app | `app/` | Expo (React Native) app. Works fully offline. |
| Vazhi Hub | `server/` | FastAPI server: sync, speech-to-text, grounded AI, partner listings, payments (test mode), Open Badges. |
| Web portal | `server/portal/` | Teacher heatmap, partner onboarding, admin approvals, sponsor impact, developer docs. Served by the hub at `/portal`. |
| Content | `content/` | One command rebuilds and validates all careers, routes, schemes and exams. |
| Docs | `docs/` | Add a language / career / scheme (one page each), problem-statement map, 4-minute demo script. |
| Status | `PRD.md`, `feature.md`, `flow.md` | The design, what is built, and how the data flows. |

The app works without the hub. The hub adds speech input, the open AI model, sync, partner listings and the web dashboards.

---

## 2. Quick start (macOS or Linux, about 15 minutes)

### 2.1 Install these first

| Tool | Version | Check |
|---|---|---|
| Node.js | 18 or newer | `node -v` |
| Python | 3.11 or newer | `python3 --version` |
| Android Studio | any recent | needed for the emulator and `adb` |

Android Studio setup (once):
1. Open **Android Studio → Device Manager → Create device** → *Pixel 6* → system image **API 33 (Google APIs)** → Finish. Start it with the ▶ button.
2. Make sure `adb` works in your terminal: `adb devices` should list `emulator-5554`. If the command is not found, add Android's platform-tools to your PATH (macOS default: `~/Library/Android/sdk/platform-tools`).

### 2.2 Install the project

```bash
./scripts/setup.sh
```

This creates the Python environment for the hub and installs the app's packages.

### 2.3 Start the hub (terminal 1)

```bash
./scripts/start-hub.sh
```

* **First start only:** it downloads about 2 GB of open models (speech and AI). Keep internet on and wait. Later starts need no internet.
* Check it: open <http://localhost:8000/portal> in a browser. You should see the Vazhi Hub page.

### 2.3b If you are not on an Apple Silicon Mac

The built-in local AI model uses Apple's MLX. On other machines pick one:
* **Ollama** (free, local): install Ollama, run `ollama pull qwen2.5:3b-instruct`, then start the hub with
  `LLM_BASE_URL=http://localhost:11434/v1 LLM_MODEL=qwen2.5:3b-instruct ./scripts/start-hub.sh`
* **No AI model:** just start the hub. Answers still work and show sources; they come straight from the records instead of being written by a model.

### 2.4 Start the app (terminal 2, emulator already running)

```bash
./scripts/start-app.sh
```

Expo installs **Expo Go** on the emulator and opens Vazhi. The first load takes about a minute.

> The emulator reaches the hub at `10.0.2.2:8000` automatically. Nothing to configure.

### 2.5 Try it

1. **Welcome:** tap a language to hear its greeting, then **Continue**, then **Add a new person**. Pick *Student*, type a name, **Start learning**.
2. **Talk to Vazhi:** answer 7 questions by tapping (or the mic), or tap *Prefer to just talk?* and type or say a sentence such as "I like fixing phones and my family needs me to earn in 2 years".
3. Open a career card: money timeline, schemes, listings, mentors, *Play for my guardian*.
4. Tap **Ask Vazhi** (purple button) and ask "Which scholarship can a girl in Tamil Nadu get for college?"
5. **Learn:** open a lesson, answer wrongly on purpose, and read the misconception feedback.
6. For the teacher side: **Me → Switch person → Add a new person → Teacher** (any 6+ digit text works as a school code here). Go to **Classes → Teach → Create a class**, open it, and tap **Load 8 sample students**. You will see the heatmap, misconceptions, strengths and *group session mode*.
7. **Web dashboard:** in the class screen the app shows the class code and teacher key. Open <http://localhost:8000/portal> → **Teacher** and sign in with them. You see the same heatmap, synced from the phone.

Follow `docs/DEMO_SCRIPT.md` for a polished 4-minute walk-through.

---

## 3. Use a real phone

1. Install the project and start the hub as above. Keep phone and laptop on the **same Wi-Fi**.
2. Easiest path: enable *Developer options → USB debugging* on the phone, plug it in, and run `./scripts/start-app.sh`. Expo installs a compatible Expo Go for you. (The Play Store version of Expo Go only supports the newest Expo version, so do not rely on it.)
3. Find your laptop's address (macOS: `ipconfig getifaddr en0`). In the app open **Me → Vazhi Hub**, enter `http://<that address>:8000`, and tap **Save and test**. You should see the AI model and speech status.
4. If the phone cannot reach the laptop, check the laptop's firewall allows port 8000.

---

## 4. Useful logins and keys (demo only)

| What | Value |
|---|---|
| Teacher web dashboard | Class code and teacher key shown inside the app on the class screen |
| Partner portal | Organisation `org_gst`, key `demo-key-org_gst` |
| Admin portal | Key `vazhi-admin` |
| API docs | <http://localhost:8000/docs> |

Change `VAZHI_SECRET` and `VAZHI_ADMIN_KEY` before any real deployment.

---

## 5. Run the checks

```bash
./scripts/test.sh
```

This validates the content, runs the 11 hub tests, type-checks the app and runs the 6 engine tests (diverse careers for 20 profiles, try-it effect, bias pairs, three-valued eligibility, mastery, safety).

Rebuild content after editing `content/kb_careers.py` or `content/kb_opps.py`:

```bash
python3 content/build_kb.py
```

---

## 6. Project layout

```
app/                    Expo app (TypeScript)
  App.tsx               shell: tabs, lock screen, Ask Vazhi, background sync
  src/screens/          Home, Discover, Learn, Opportunities, Classes, Teacher, Me, Ask
  src/engine.ts         matching, eligibility, mastery, safety (pure functions, tested)
  src/voice.ts          speaking in 8 languages, voice packs (packs.ts)
  src/stt.ts            push-to-talk and option matching
  src/sync.ts           consent-gated, idempotent sync
  src/store.ts          local-first data store (saved to the phone)
  src/data/             careers, routes, schemes, exams, lessons, questions (built from content/)
  tests/                engine tests
server/                 Vazhi Hub (FastAPI)
  app/main.py           all endpoints
  app/ai.py kb.py       retrieval + open model + refusal
  app/voice.py          Whisper speech-to-text
  portal/index.html     web portal
  tests/                hub tests
content/                content generators and quality gates
docs/                   guides, compliance map, demo script
scripts/                setup, start, test
```

---

## 7. How it answers the problem statement

Full map: `docs/COMPLIANCE.md`. In short:

* **Discover:** guided or free voice conversation fills one profile; 30 careers always include vocational, non-STEM and earn-sooner options; Try-it reactions count more than what a student says.
* **Learn:** a route for every career, 14 exams, a maths chapter where every wrong answer has its own misconception, feedback and worked example.
* **Opportunity:** 30 schemes checked by a three-valued eligibility engine (unknown never means eligible); partner listings filtered by age; mentoring only in groups.
* **Connect and Earn:** partner portal, schema.org listings, OAuth client credentials, interest counts only (partners never see names).
* **Facilitator mode:** class code, consent records, heatmap with shape and number, strength flags with reasons, recommendations students can decline, group session for one phone.
* **Sustainability:** teachers publish classes as free, pay-per-module or monthly; sponsor seats; 85/15 split with a 7-day payout hold (test mode).
* **Open and extendable:** Apache-2.0, content as data, one-page guides in `docs/`, OpenAPI at `/docs`.

---

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `adb: command not found` | Add Android's `platform-tools` folder to your PATH, then reopen the terminal. |
| `adb devices` shows nothing | Start the emulator from Android Studio first, or plug in the phone with USB debugging on. |
| Expo Go says "isn't responding" on the first launch | The emulator is slow the first time. Tap **Wait**. |
| Blank white screen in Expo Go | Close Expo Go, reopen it, then run `./scripts/start-app.sh` again. |
| App says "Hub not reachable" | Is `./scripts/start-hub.sh` running? On a phone, set the laptop address in **Me → Vazhi Hub**. |
| First AI answer is slow | The model warms up once (about 10 seconds). After that answers take 2 to 6 seconds. |
| Speech does not work | Allow the microphone when asked. Speech needs the hub. The emulator microphone is often silent; use a real phone or type instead. |
| Other-language audio says "Playing English" | The phone has no voice for that language, or you have not downloaded the pack yet. Install the language's text-to-speech voice in Android settings, and tap **Me → Download pack** while online. |
| Reset everything | In the app: **Me → Delete my data**. Hub: stop it and delete `server/vazhi.db`. |
| Port 8000 busy | Stop the other program, or start the hub with another port and enter it in **Me → Vazhi Hub**. |

Windows: the `scripts/*.sh` files need Git Bash or WSL. Without them run the same commands by hand: `python -m venv server\.venv`, `server\.venv\Scripts\pip install -r server\requirements.txt`, `cd app && npm install`, then `server\.venv\Scripts\uvicorn app.main:app --host 0.0.0.0 --port 8000` and `cd app && npx expo start --android`.

Docker (hub only): `docker compose up --build`, then `docker compose exec ollama ollama pull qwen2.5:3b-instruct`.

---

## 9. Honest limits

* Scheme and career records were assembled from official sources but are **not yet verified by a person**. The app labels them "Confirm on the official site". Have them checked before any pilot.
* Partner listings, mentors and the sample class are **demo data**, labelled as such.
* Payments are **test mode**. Consent routes are school-assisted and local. Get legal review before use with real children.
* Speech recognition quality is modest for Tamil and other Indian languages; the app always confirms uncertain speech and lets students tap.
* Android is the tested platform. Audio in languages other than English and Tamil depends on the phone having that language's voice and on a one-time online translation.
* Not built: voice-note doubts, audio recording in the module builder, push reminders, real payments, 200% font-size verification.

Licence: Apache-2.0 (code). Original content is intended as CC BY-SA 4.0.
