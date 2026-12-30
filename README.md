# SmokeFree

> *Quit at your pace. Celebrate every victory.*

SmokeFree is an offline-first, Android-first (iOS-compatible) mobile application built with React Native, Expo (SDK 58), TypeScript, Expo Router, and SQLite. It acts as a personal smoking cessation companion, accountability partner, experience journal, and milestone tracker for people who want to quit immediately, reduce gradually, or maintain a smoke-free streak.

## Key Features

- **Offline-first SQLite persistence:** All data is stored privately on-device across 15 SQLite tables with append-only transactional migrations (`v1 → v11`, WAL mode, foreign keys enabled).
- **Personalised onboarding:** 5-step setup supporting *Quit immediately*, *Reduce gradually*, and *Already smoke-free*, with Nigerian Naira (`₦`, integer kobo) defaults.
- **3-Mode Adaptive Home Dashboard:**
  - **Immediate Quitting:** Live Days/Hours/Minutes clock, current streak, 12-stage next-milestone countdown, active focus challenge timer, cigarettes avoided, Naira saved, cravings resisted, level/points, and prominent Craving SOS CTA.
  - **Gradual Reduction:** Daily cigarette allowance, remaining count, circular daily progress ring, weekly reduction chart using historical daily targets, upcoming reduction milestones, 1-tap step-down & transition to full quit.
  - **Maintenance:** Overall smoke-free progress, current & longest previous streaks, next milestone, relapse prevention, and historical achievements.
- **Configurable Smoke-Free Challenges & 12-Stage Milestones:** Timestamp-persisted challenge timers (`30m`–`90d` + custom) that stay accurate across backgrounding and device restarts without resetting the main smoke-free clock.
- **Craving SOS Sanctuary:** Full-screen guided intervention with 10 triggers, configurable resistance timers (`5m`–`60m` + custom), 8 coping activities (including animated 4-4-6 breathing respecting reduced-motion preferences), restart-safe pause/resume/safe exit, explicit outcome confirmation, and personal quit reasons.
- **Mature Gamification & Activities:** Deduplicated `reward_ledger` points, 5 levels (*Beginner → Challenger → Determined → Champion → Smoke-Free Hero*), daily & ISO-8601 weekly challenges, and permanently preserved lifetime badges.
- **Accountability & Daily Check-Ins:** 3-question Daily Check-In journal (`+15 pts`), contextual local reminders with quiet hours and a max-2/day cap via Expo Notifications.
- **Progress Journal, Insights & Savings (`₦`):** Personal behavioural insights (with strict data-sufficiency thresholds), filterable Experience Journal (*All / Check-ins / Cravings / Logs*), transparent baseline disclosure, Naira savings goals, and an educational health recovery timeline.
- **Compassionate Lapse Recovery:** Atomic lapse recording that archives the prior streak to `streak_history` while permanently preserving all earned milestones, badges, points, and savings goals, with options to resume immediately or switch to gradual reduction.
- **Privacy & Data Control:** Evidence-informed professional support & general NRT information (no dosage prescriptions), full 15-table JSON export, and confirmed local reset.

## Architecture

```text
src/
  app/            Expo Router screens & layouts (5 tabs: Home, Progress, Craving SOS, Activities, Profile + modal flows)
  components/     Reusable accessible UI components & SVG visualisations
  db/             SQLite migrations (v1–v11), repositories & DatabaseProvider
  domain/         Pure TypeScript business logic, insights engine & validation
  providers/      Settings, Profile, Logs, Timers & Feedback React context providers
  services/       Local notification scheduling & quiet-hours planner
  theme/          Light & dark nature-inspired colour tokens & Inter typography
docs/             Architecture audit, user journeys, QA report & release checklist
```

## Getting Started

### Prerequisites

- Node.js 20+
- Expo Go installed on your Android device (for live development) or EAS CLI for standalone APKs

### Install & Run Locally

```bash
npm install
npx expo start --go
```

### Quality Checks & Tests

```bash
npm run typecheck
npm run lint
npm test -- --ci
npx expo-doctor
```

All 27 test suites (117 tests) run real SQLite migrations and repository tests offline via `node:sqlite`.

## Building & Upgrading on Android (EAS Build)

- **Application ID:** `com.smokefree.app`
- **Current Release:** `1.1.0` (`android.versionCode: 2`)

1. Sign in to EAS CLI (if not already signed in):
   ```bash
   npx eas-cli login
   ```
2. Build an installable Android APK (`preview` profile — installs cleanly over existing `v1.0.0` without losing user data):
   ```bash
   npx eas-cli build -p android --profile preview
   ```
3. Build a Google Play App Bundle (`.aab`, `production` profile):
   ```bash
   npx eas-cli build -p android --profile production
   ```
