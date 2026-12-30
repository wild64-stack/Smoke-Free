# SmokeFree — Existing Application Audit & Gap Analysis

**Date:** 30 December 2026
**Baseline Commit:** `e8d2c11` (`main`)
**Baseline Automated Checks:**
- `npm run typecheck` (`tsc --noEmit`): **0 errors**
- `npm run lint` (`expo lint`): **0 errors, 0 warnings**
- `npm test -- --ci`: **15 test suites, 74 tests passed**
- `npx expo-doctor`: **20/20 checks passed**

---

## 1. Current Technical & Feature Inventory

### Stack & Runtime
- **Framework:** Expo SDK `58.1.5`, React `19.3.0`, React Native `0.88.2`, TypeScript `~6.0.3`
- **Routing:** `expo-router ~58.1.2` (`src/app/`), `<Stack.Protected>` onboarding guard
- **Storage:** `expo-sqlite ~58.0.20` (`smokefree.db`), WAL mode, `PRAGMA foreign_keys = ON`, transactional versioned migrations (`PRAGMA user_version = 6`)
- **UI & Media:** `@expo/vector-icons`, `react-native-svg`, `expo-font` + `@expo-google-fonts/inter` (4 optimised weights), `expo-haptics`, `expo-notifications`, `react-native-safe-area-context`
- **Defaults:** Nigeria (`NG`), Nigerian Naira (`NGN` / `₦`), monetary values stored in integer kobo.

### Screens & Routes (`src/app/`)
| Route | File | Current Role |
|---|---|---|
| `/` (Tab 1) | `src/app/(tabs)/index.tsx` | Adaptive Home Dashboard (Mode A: Reduce, Mode B: Smoke-Free) |
| `/progress` (Tab 2) | `src/app/(tabs)/progress.tsx` | 3-segment view: Trends · Savings (`₦`) · Health |
| `/support` (Tab 3) | `src/app/(tabs)/support.tsx` | Craving SOS entry, Personal Quit Reasons, Craving History, Support link |
| `/rewards` (Tab 4) | `src/app/(tabs)/rewards.tsx` | 5 Levels, Points, 3 Daily Challenges, 10 Lifetime Badges |
| `/profile` (Tab 5) | `src/app/(tabs)/profile.tsx` | Plan summary, Daily reminder, Theme, Support link, Export & Reset |
| `/onboarding` | `src/app/onboarding/index.tsx` | 5-step onboarding wizard (Welcome, Name, Path, Baseline, Date & Preview) |
| `/edit-profile` | `src/app/edit-profile.tsx` | Edit name, quit mode, baseline, daily allowance, pack price, quit date |
| `/log-smoke` | `src/app/log-smoke.tsx` | Create/edit/delete cigarette or slip entry |
| `/log-craving` | `src/app/log-craving.tsx` | Create/edit/delete retrospective craving entry |
| `/add-savings-goal` | `src/app/add-savings-goal.tsx` | Create personal `₦` savings goal |
| `/craving-sos` | `src/app/craving-sos.tsx` | Full-screen 7-step Craving SOS sanctuary |
| `/cessation-support` | `src/app/cessation-support.tsx` | Nigeria & WHO cessation support + general NRT educational info |

### SQLite Schema (v1–v6 in `src/db/migrations.ts`)
| Version | Table(s) | Purpose |
|---|---|---|
| v1 | `settings` | Key/value preferences (`themePreference`, `currency`, `country`, `remindersEnabled`, `reminderTime`) |
| v2 | `user_profile` | Single-row (`id = 1`) profile, cessation mode, baseline, pack price (kobo), quit/target date, daily target |
| v3 | `smoke_logs`, `craving_logs` | Timestamped cigarette/slip logs and craving logs with `date_key` indexes |
| v4 | `savings_goals` | Personal financial savings goals in integer kobo |
| v5 | `quit_reasons` | Personal motivation statements shown inside Craving SOS |
| v6 | `unlocked_achievements` | Permanently persisted lifetime badge unlocks (`INSERT OR IGNORE`) |

### Domain Modules (`src/domain/`) & Providers (`src/providers/`)
- **Domain:** `settings.ts`, `locale.ts`, `profile.ts`, `logs.ts`, `stats.ts`, `savings.ts`, `reductionPlan.ts`, `analytics.ts`, `cravingSos.ts`, `rewards.ts`.
- **Providers:** `DatabaseProvider` → `SettingsProvider` → `ProfileProvider` → `LogsProvider`.

---

## 2. Screen-by-Screen UX Audit

| Screen | Current Primary CTA | UX Gaps Identified |
|---|---|---|
| **Home (`index.tsx`)** | `"I'm Having a Craving"` (in both modes) | 1) `quit_now` and `already_quit` render identical UI — no dedicated Maintenance mode (longest previous streak, relapse prevention). 2) In Reduction mode, `"Log a cigarette"` should be the primary CTA above `"I'm Having a Craving"`. 3) No countdown text to next milestone (`"3h 20m to go"`). 4) No active configurable smoke-free challenge card or daily check-in prompt. |
| **Progress (`progress.tsx`)** | `"Log cigarette / slip"` (Trends) / `"Add savings goal"` (Savings) | 1) No behavioural insights synthesized from craving logs. 2) No unified experience journal combining daily check-ins, cravings, and logs. 3) Historical weekly/calendar days evaluate against today's `dailyTargetCigs` instead of historical target values. 4) No transparent baseline formula caption next to avoided/saved numbers. |
| **Support (`support.tsx`)** | `"Start Craving SOS"` | 1) Tab label `"Support"` does not communicate one-tap craving rescue as clearly as `"Craving SOS"`. 2) No resume banner if a craving timer was interrupted. |
| **Craving SOS (`craving-sos.tsx`)** | `"Begin"` / `"Continue"` / `"Save & finish"` | 1) Fixed 5-minute countdown stored only in React state (`setInterval`) — loses elapsed time on phone lock, app close, or reboot. 2) Only 8 triggers (missing `Anxiety`, `Alcohol`, `Work pressure`, `Seeing someone smoke`). 3) No selectable resistance durations (`5, 10, 15, 30, 60, Custom`). 4) No selectable coping strategy saved to `craving_logs`. 5) No dedicated post-session review summary. |
| **Rewards (`rewards.tsx`)** | None (read-only screen) | 1) Completely passive — lacks a primary action CTA connecting daily actions to rewards. 2) Points are recalculated dynamically rather than tracked via a deduplicated event ledger (`reward_ledger`). 3) No weekly challenges or reward activity history. |
| **Log Smoke (`log-smoke.tsx`)** | `"Save entry"` / `"Record slip"` | 1) Returns silently via `router.back()` without visible confirmation feedback. 2) Recording a slip does not archive the completed streak to `streak_history` or guide the user through a compassionate recovery/plan-resume screen. |
| **Profile (`profile.tsx`)** | `"Edit profile"` | 1) Only one generic daily reminder toggle; lacks quiet hours, milestone approaching alerts, craving-window prep alerts, and frequency caps. |

---

## 3. Feature-by-Feature Gap Matrix

| Capability | Current State | Target Vision | Planned Phase |
|---|---|---|---|
| **Navigation & Action Feedback** | 5 tabs (`Home · Progress · Support · Rewards · Profile`); silent modal returns | Clear 5-tab IA (`Home · Progress · Craving SOS · Activities · Profile`); global post-action feedback banner; 1 clear Primary CTA per screen | Phases 2–3 |
| **Adaptive Dashboards** | 2 modes (`reduce` vs `smoke_free`) | 3 modes: **Immediate**, **Gradual Reduction**, and **Maintenance** (with longest streak & relapse prevention) | Phase 3 |
| **Timers & 12 Milestones** | 11 milestones; no configurable challenges; no `streak_history` | 12 milestones (`30m` → `90d`+); configurable timestamp-persisted challenges separated from overall duration & current streak; permanent `milestone_records` & `streak_history` | Phase 4 |
| **Gradual Reduction** | Static `daily_target_cigs`; linear taper preview only | `reduction_target_history` for accurate past-day evaluation, upcoming reduction milestones, contextual post-log coaching, 1-tap transition to Smoke-Free | Phase 5 |
| **Craving SOS** | Fixed 5m in-memory timer; 8 triggers; no coping strategy saved | Persisted `active_craving_session` (survives restart); 10 triggers; 5/10/15/30/60/Custom durations; 8 coping activities; explicit outcome confirmation | Phase 6 |
| **Gamification** | Dynamic points; 3 daily challenges; 10 badges | Deduplicated `reward_ledger` (`UNIQUE event_key`), daily + weekly challenges, milestone celebrations, personal reward history | Phase 7 |
| **Accountability & Check-Ins** | Single daily reminder toggle | 3-question Daily Check-In journal (`daily_checkins`); contextual local reminders with quiet hours & max-2/day cap | Phase 8 |
| **Personal Insights & Journal** | Raw lists only | Data-sufficiency-gated behavioural insights (triggers, resistance rate, time-of-day, effective coping) + unified filterable Experience Journal | Phase 9 |
| **Lapse Management** | Resets live clock; preserves lifetime stats | Atomic `recordLapseTransaction` archiving streak to `streak_history` + compassionate `lapse-recovery` screen preserving all achievements & offering 1-tap resume or plan adjustment | Phase 10 |

---

## 4. User Journey Coverage Assessment (A–I)

| Journey | Status | Key Friction / Missing Link |
|---|---|---|
| **A.** New user onboarding | **Complete** | Solid 5-step flow; can later offer initial challenge choice post-onboarding |
| **B.** Quitting immediately | **Partial** | Missing next-milestone countdown, active configurable challenge, and daily check-in |
| **C.** Gradual reduction | **Partial** | Wrong primary CTA weight on Home; no target history or ready-to-quit bridge |
| **D.** Experiencing a craving | **Partial** | Timer is in-memory only; missing selectable durations, coping strategies, and 2 triggers |
| **E.** Completing a craving challenge | **Partial** | No deduplicated reward ledger or post-session reflection summary |
| **F.** Reaching a smoke-free milestone | **Partial** | Milestones not persisted in `milestone_records`; no celebration banner |
| **G.** Recording a cigarette or lapse | **Partial** | No streak archiving, no compassionate recovery screen, no silent-return feedback |
| **H.** Reviewing weekly progress | **Partial** | Missing behavioural insights and unified check-in/craving/log journal |
| **I.** Former smoker maintenance | **Missing** | Shares Immediate UI; lacks longest previous streak & relapse-prevention focus |

---

## 5. Forward SQLite Migration Plan (v7–v11) & Risk Register

### Append-Only Migration Plan (Preserving v1–v6)
- **v7 (Phase 4):** `smoke_free_challenges`, `streak_history`, `milestone_records`
- **v8 (Phase 5):** `reduction_target_history`
- **v9 (Phase 6):** `ALTER TABLE craving_logs` (`coping_strategy`, `target_duration_seconds`) + `active_craving_session`
- **v10 (Phase 7):** `reward_ledger`, `challenge_completions`
- **v11 (Phase 8):** `daily_checkins`

### Key Technical Risks & Mitigations
1. **Upgrading installed APK users (`v6 → v11`):** Every new migration must be strictly additive, transactional, and verified by an automated `v6 → v11` upgrade test with pre-populated data (Phase 11).
2. **Timer drift & app kills on Android:** Never rely on `setInterval` counters as source of truth; store UTC `started_at` / `target_end_at` / `paused_at` in SQLite and recalculate on render + `AppState` `'active'`.
3. **Export & Reset drift:** Every phase adding a table must simultaneously update `src/db/dataManagementRepository.ts` so export/reset never leave orphaned rows.
4. **SDK 58 EAS Build compatibility:** Preserve `"overrides"` in `package.json` (`react-native-worklets: 0.13.3`, `react-native-reanimated: 4.7.1`) and verify `npx expo-doctor` stays 20/20.
