# 🚀 Vazhi (வழி) • Setup & Execution Guide

Welcome to **Vazhi** — an offline-first learning-to-livelihood platform designed for rural education, career discovery, and skills credentials.

This guide provides step-by-step instructions to run the **Mobile App on an Android Studio Emulator**, as well as how to run the backend API and web portal.

---

## 📋 System Requirements & Prerequisites

Make sure the following software is installed on your computer:

1. **Node.js** (v18 or v20 LTS recommended): [https://nodejs.org](https://nodejs.org)
2. **Android Studio**: [https://developer.android.com/studio](https://developer.android.com/studio)
   - Android Virtual Device (AVD) / Emulator configured (recommended: **Pixel 4 / 5 / 6 running Android 11, 12, or 13**).
   - Android SDK Platform-Tools (`adb`) added to your system `PATH`.
3. **Python 3.10+** (to run the backend API): [https://python.org](https://python.org)

---

## 📱 Part 1: Running the Mobile App on Android Emulator

### Step 1: Start Your Android Studio Emulator
1. Open **Android Studio**.
2. Open the **Device Manager** (Virtual Device Manager):
   - In Android Studio welcome window or top toolbar: Click **More Actions (three dots)** ➔ **Virtual Device Manager** (or **Tools ➔ Device Manager**).
3. Click the **Play (▶)** button next to your configured virtual device (e.g. *Pixel 5 API 33*).
4. Wait until the emulator is fully booted up to the Android home screen.
5. *(Optional verification)* Open your terminal and check that adb detects the emulator:
   ```bash
   adb devices
   ```
   You should see `emulator-5554   device`.

---

### Step 2: Install Mobile App Dependencies
Open a terminal in the cloned repository folder:

```bash
cd app
npm install
```

> **Note**: Uses lightweight Expo SDK 51, React Native 0.74, Zustand, and Expo Audio/Speech modules.

---

### Step 3: Launch the App on the Emulator

With your Android Emulator running, run:

```bash
npm run android
```
*(or run `npx expo start --android`)*

**What happens next**:
- Expo CLI bundles the project.
- It will automatically install **Expo Go** on your emulator (if not already installed).
- The Vazhi app opens directly on your emulator screen!

> 💡 **Tip**: If Expo prompts to install Expo Go on the emulator, press `y` in the terminal.
> 💡 **Tip 2**: To run with an interactive terminal menu or QR code, simply run `npx expo start`.

---

## ⚙️ Part 2: Running the Backend API (Optional for Offline Testing)

The Vazhi app is **100% offline-first**! All career profiling, Quadratic Equations math practice, Try-It simulations, and eligibility evaluations run locally on the phone using the bundled `content.db` SQLite database.

If you also want to test cloud sync, AI tutor endpoints, and voice proxy:

```bash
cd api
pip install -r requirements.txt
python main.py
```

The API will start on: **`http://localhost:8000`**
- Interactive Swagger API Documentation: [http://localhost:8000/docs](http://localhost:8000/docs)

*(Alternatively, if you use Docker, run `docker-compose up --build` from the root folder).*

---

## 🌐 Part 3: Running the Teacher & Partner Web Portal

To test the Teacher Diagnostic Heatmap and Verified Partner Portal:

1. Navigate to the `web/` folder:
   ```bash
   cd web
   ```
2. Open `index.html` directly in your web browser (Chrome, Edge, Firefox, or Safari), or serve it with a local static server:
   ```bash
   npx serve .
   ```

---

## 🌟 Key Features to Explore in the App

1. **Onboarding & Profiles**:
   - Tap language toggle (**தமிழ் / English**) to hear audio greetings.
   - Choose an animal avatar (**🦁 Lion, 🐘 Elephant, 🦚 Peacock, 🦌 Deer**).
   - Enter your name and class (8–12).
2. **Discover (🧭)**:
   - Walk through the 3-step offline profiling wizard.
   - Review diverse career recommendations with **Earn Block** (years to first income, stipend, training expenses).
3. **Try-It (🛠️)**:
   - Play 2-minute hands-on micro-simulations (Electrical Switchboard Wiring, Tailoring Seam Margins, Soil Moisture Agritech, First Aid).
   - Tap revealed enjoyment emoji (**😀 😐 😞**) to adjust your career match.
4. **Learn (💡)**:
   - Practice Class 10 Quadratic Equations.
   - Choose wrong answers to see the targeted misconception engine trigger instant feedback.
   - Tap **"❓ Stuck? Need Help"** to trigger the 4-tier escalation flow (Worked Example $\rightarrow$ Voice Doubt $\rightarrow$ Community Lesson $\rightarrow$ AI Tutor).
5. **Revise (🔄)**:
   - 10-minute daily review sessions focusing strictly on sub-mastery concepts without streak guilt.
6. **Opportunities (🎓)**:
   - Explore verified scholarships (NMMS, TRUST, PMKVY, ITI Grants) with deterministic 3-valued eligibility checks.
7. **Door Card (🪪)**:
   - View your verifiable skill credential with teacher endorsement stamp and DPDP privacy toggles.

---

## 🛠️ Troubleshooting & FAQ

* **Issue: "No Android device found"**
  - Make sure your Android Studio emulator is running and visible on screen.
  - Run `adb devices` in your terminal. If unauthorized or blank, restart the emulator from Android Studio Device Manager.
* **Issue: Android emulator cannot reach `localhost:8000` for backend**
  - Note that in the Android Emulator, `10.0.2.2` represents the host computer's `localhost`. If connecting the emulator to the local backend, you can run:
    ```bash
    adb reverse tcp:8000 tcp:8000
    ```
    This bridges port 8000 between the emulator and your machine!
