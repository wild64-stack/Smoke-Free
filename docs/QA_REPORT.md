# SmokeFree — Phase 11 QA & Data Integrity Report

**Version:** `1.1.0` (`android.versionCode: 2`, `com.smokefree.app`)  
**Database Schema:** SQLite v11 (15 tables, append-only migrations v1 → v11)  
**Verification Date:** 2026-12-30

---

## 1. Automated Verification Results

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` (`tsc --noEmit`) | **PASS** (0 errors) |
| ESLint | `npm run lint` (`expo lint`) | **PASS** (0 errors, 0 warnings) |
| Unit & Integration Tests | `npm test -- --ci` | **PASS** (**27 / 27 suites, 117 / 117 tests**) |
| Expo Project Health | `npx expo-doctor` | **PASS** (**20 / 20 checks**) |
| Android Production Bundle | `npx expo export --platform android` | **PASS** (1,448 modules, 31 assets, 3.3 MB `.hbc`) |

---

## 2. Test Suite Inventory (27 Suites / 117 Tests)

### Domain & Business Logic (11 Suites)
- `src/domain/__tests__/profile.test.ts` — Profile validation, baseline & cost-per-cigarette math (integer kobo).
- `src/domain/__tests__/settings.test.ts` — Theme, currency, notification preferences, quiet-hours validation.
- `src/domain/__tests__/logs.test.ts` — Smoke & craving log validation, daily aggregation.
- `src/domain/__tests__/stats.test.ts` — Smoke-free duration, cigarettes avoided, estimated savings.
- `src/domain/__tests__/timers.test.ts` — 12-stage milestone engine (`30m`–`90d` + `6m`, `1y`), persisted challenge timestamps.
- `src/domain/__tests__/reduction.test.ts` — Gradual reduction plan calculation & local-midnight day boundaries.
- `src/domain/__tests__/phase5.test.ts` — Historical daily target resolution, upcoming reduction milestones, contextual post-log feedback.
- `src/domain/__tests__/cravingSos.test.ts` — 10 triggers, resistance durations, 8 coping activities, pause/resume timer math.
- `src/domain/__tests__/rewards.test.ts` — Points, 5 achievement levels, ISO-8601 weekly challenges, daily challenges.
- `src/domain/__tests__/checkinsAndReminders.test.ts` — 3-question check-ins, quiet-hours wrap-around, max-2/day notification planner.
- `src/domain/__tests__/insights.test.ts` — Personal behavioural insights with strict data-sufficiency thresholds.

### SQLite Persistence, Migrations & Integration (16 Suites)
- `src/db/__tests__/migrations.test.ts` — Schema creation and migration idempotency.
- `src/db/__tests__/migrationIntegrity.test.ts` — **Direct v6 → v11 upgrade** (installed `v1.0.0` schema populated with real rows) confirming zero data loss, plus step-by-step `v1 → v11` replay.
- `src/db/__tests__/endToEndJourneys.test.ts` — Full cross-repository SQLite journey: onboarding → smoke-free challenge → deduplicated reward ledger → restart-safe Craving SOS pause/resume → daily check-in → insights generation → atomic lapse recovery preserving milestones/badges/ledger → full JSON export → atomic reset.
- `src/db/__tests__/profileRepository.test.ts`
- `src/db/__tests__/settingsRepository.test.ts`
- `src/db/__tests__/logsRepository.test.ts`
- `src/db/__tests__/savingsRepository.test.ts`
- `src/db/__tests__/reasonsRepository.test.ts`
- `src/db/__tests__/achievementsRepository.test.ts`
- `src/db/__tests__/timersRepository.test.ts`
- `src/db/__tests__/reductionRepository.test.ts`
- `src/db/__tests__/cravingSessionRepository.test.ts`
- `src/db/__tests__/rewardsRepository.test.ts`
- `src/db/__tests__/checkinsRepository.test.ts`
- `src/db/__tests__/lapseRepository.test.ts`
- `src/db/__tests__/dataManagementRepository.test.ts`

---

## 3. Data Integrity & Upgrade Verification

1. **In-Place Upgrade (`v1.0.0` v6 → `v1.1.0` v11):**
   - Verified via `migrationIntegrity.test.ts` against real SQLite (`node:sqlite`).
   - All existing v6 tables (`settings`, `user_profile`, `smoke_logs`, `craving_logs`, `savings_goals`, `quit_reasons`, `unlocked_achievements`) retain 100% of rows and values after applying v7–v11 migrations.
   - `craving_logs` receives `coping_strategy` and `target_duration_seconds` columns without rewriting or dropping prior rows.
2. **Cross-Screen Consistency Fix (Phase 11):**
   - Synced `ledgerPoints` on focus in `src/app/(tabs)/index.tsx` so the Home dashboard's `Level X · Y pts` summary card always matches the Activities tab's authoritative `reward_ledger` total.
3. **Deduplication & Atomic Transactions:**
   - `reward_ledger` enforces `UNIQUE(event_key)` so repeating the same milestone, craving resistance, check-in, or daily/weekly challenge never awards duplicate points.
   - `recordLapseTransaction` atomically records the smoke log, archives the prior streak to `streak_history`, cancels any active challenge, and preserves all `milestone_records`, `unlocked_achievements`, `reward_ledger`, and `savings_goals`.
4. **Export & Reset Completeness:**
   - `exportAllData` exports all 15 v11 tables into a single structured JSON payload.
   - `resetAllData` atomically clears all user tables and restores default settings without leaving orphaned rows.

---

## 4. Physical Android Device Manual QA Checklist

To be verified on the installed Android device once the `v1.1.0` (`versionCode: 2`) APK is built after Phase 12:

- [ ] **In-Place Install:** Install `v1.1.0` APK directly over existing `v1.0.0` (`com.smokefree.app`) — confirm existing profile, logs, goals, and achievements load intact without re-onboarding.
- [ ] **Offline Mode:** Enable Airplane Mode and verify Home, Progress, Craving SOS, Activities, Daily Check-In, and Profile all operate with zero network errors.
- [ ] **Timer Persistence:** Start a Smoke-Free Challenge and a Craving SOS countdown; background the app and force-close/reopen; verify remaining time is accurate from persisted timestamps.
- [ ] **Lapse Recovery:** Log a cigarette in Immediate/Maintenance mode → verify compassionate Lapse Recovery flow opens, prior streak is archived, and earned milestones/badges/points remain intact.
- [ ] **Gradual Reduction:** Switch to Reduce mode → log cigarettes, confirm contextual feedback, test "Step down" and "I'm ready to quit completely" transitions.
- [ ] **Notifications & Quiet Hours:** Configure reminders and quiet hours in Profile; confirm permissions prompt cleanly and no notifications fire during quiet hours.
- [ ] **Theme & Export:** Toggle Light/Dark mode across all 5 tabs and modals; run JSON data export and confirm share sheet opens cleanly.
