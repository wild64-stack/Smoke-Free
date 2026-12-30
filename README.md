# SmokeFree

> *Quit at your pace. Celebrate every victory.*

SmokeFree is an offline-first Android-first (iOS-compatible) mobile application built with React Native, Expo, TypeScript, Expo Router, and SQLite. It supports people who want to reduce smoking gradually, quit immediately, or maintain an existing smoke-free streak.

## Key Features

- **Offline-first local storage:** All user data is stored privately on-device in SQLite with versioned transactional migrations (`PRAGMA user_version`, WAL mode, foreign keys enabled).
- **Personalised onboarding:** 5-step setup supporting three paths — *Quit right now*, *Cut down gradually*, and *Already smoke-free* — with Nigerian Naira (`₦`) defaults.
- **Adaptive Home Dashboard:**
  - **Mode A (Gradual Reduction):** Daily cigarette allowance, remaining count, circular daily progress ring, weekly reduction bar chart, cigarettes avoided, Naira saved, points, and level.
  - **Mode B (Smoke-Free Mode):** Live Days / Hours / Minutes counter, milestone progress ring, current & next achievement, cigarettes avoided, Naira saved, general health recovery highlight, and weekly progress.
- **Behaviour logging:** Non-judgmental logging, editing, and deletion of cigarettes, slips, and cravings with triggers and reflection notes. Recording a slip never erases lifetime achievements or total savings.
- **Progress, Savings (`₦`) & Health:** 7-day & 4-week consumption trends, monthly smoke-free calendar, personalised weekly gradual reduction taper plan, Naira savings projections & personal savings goals, and an educational health recovery timeline.
- **Craving SOS Sanctuary:** Full-screen 7-step guided intervention with an animated 4-4-6 breathing circle (respecting reduced-motion preferences), a functional 5-minute countdown timer with pause/resume/safe exit, practical distractions, personal reasons to quit, and SQLite session persistence.
- **Rewards & Gamification:** Five levels (*Beginner → Challenger → Determined → Champion → Smoke-Free Hero*), daily challenges, and permanently preserved lifetime badges.
- **Local reminders & support:** Optional offline daily check-in reminders via Expo Notifications, evidence-informed professional support & general NRT information (without prescribing dosages), JSON data export, and confirmed local reset.

## Architecture

```text
src/
  app/            Expo Router screens & layouts (5-tab bar + modal flows)
  components/     Reusable accessible UI components & SVG visualisations
  db/             SQLite migrations (v1–v6), repositories & DatabaseProvider
  domain/         Pure TypeScript business logic & input validation
  providers/      Settings, Profile & Logs React context providers
  services/       Local notification scheduling
  theme/          Light & dark nature-inspired colour tokens & Inter typography
```

## Getting Started

### Prerequisites

- Node.js 20+
- Expo Go installed on your Android device (from Google Play)

### Install & Run Locally

```bash
npm install
npx expo start --go
```

Scan the QR code in Expo Go (ensure your phone and computer are on the same Wi-Fi network, or pass `--tunnel`).

### Quality Checks & Tests

```bash
npm run typecheck
npm run lint
npm test -- --ci
```

## Building for Android (EAS Build)

1. Install and sign in to EAS CLI:
   ```bash
   npm install -g eas-cli
   eas login
   ```
2. Build a directly installable Android APK (`preview` profile):
   ```bash
   eas build -p android --profile preview
   ```
3. Build a Google Play App Bundle (`.aab`, `production` profile):
   ```bash
   eas build -p android --profile production
   ```
