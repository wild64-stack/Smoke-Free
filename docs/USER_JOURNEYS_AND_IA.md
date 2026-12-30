# SmokeFree — User Journey Mapping & Information Architecture

**Date:** 30 December 2026
**Governing Philosophy:** *Every screen should guide. Every action should count. Every milestone should mean something.*

---

## 1. Finalized Navigation Architecture

### Bottom Tab Bar (5 Tabs)

| Position | Tab Label | Route File | Icon (Focused / Outline) | Single Clear Purpose |
|---|---|---|---|---|
| 1 | **Home** | `src/app/(tabs)/index.tsx` | `home` / `home-outline` | Adaptive command centre showing current status, next milestone, and one primary action |
| 2 | **Progress** | `src/app/(tabs)/progress.tsx` | `stats-chart` / `stats-chart-outline` | Personal insights, experience journal, Naira (`₦`) savings, and milestones/health timeline |
| 3 | **Craving SOS** | `src/app/(tabs)/support.tsx` *(tab title: `Craving SOS`)* | `leaf` / `leaf-outline` | Immediate urge rescue, active craving timer resume, personal reasons, and craving history |
| 4 | **Activities** | `src/app/(tabs)/rewards.tsx` *(tab title: `Activities`)* | `sparkles` / `sparkles-outline` | Daily check-in, smoke-free challenges, daily & weekly challenges, levels, and lifetime badges |
| 5 | **Profile** | `src/app/(tabs)/profile.tsx` | `person` / `person-outline` | Quitting plan management, reminders & quiet hours, appearance, professional support/NRT, data export/reset |

*Rationale:* Keeping the existing file names (`support.tsx`, `rewards.tsx`) while updating their tab labels, icons, and layouts preserves deep links and avoids unnecessary route churn, while giving users a crystal-clear mental model: **Home** (status + next action), **Progress** (journal + insights + savings), **Craving SOS** (centre thumb-reach rescue), **Activities** (doing + earning), **Profile** (plan + settings).

### Modal & Stack Routes (`src/app/`)

| Route | Presentation | Purpose |
|---|---|---|
| `/onboarding` | Protected initial stack | 5-step first-launch setup (shown until `user_profile` exists) |
| `/craving-sos` | `fullScreenModal` | Deep Forest distraction-free Craving SOS intervention with persisted countdown |
| `/log-smoke` | `modal` | Record, edit, or delete a cigarette or slip entry |
| `/log-craving` | `modal` | Retrospective craving log / edit / delete |
| `/challenge-setup` | `modal` *(Phase 4)* | Configure and start an independent smoke-free challenge |
| `/daily-checkin` | `modal` *(Phase 8)* | 60-second 3-question daily accountability check-in |
| `/lapse-recovery` | `card` / `modal` *(Phase 10)* | Compassionate post-lapse reassurance, preserved achievements, and plan resume/adjust |
| `/add-savings-goal` | `modal` | Create a personal `₦` savings goal |
| `/edit-profile` | `card` | Edit name, quitting mode, baseline, daily allowance, pack price, quit/target date |
| `/cessation-support` | `card` | Evidence-informed Nigeria & WHO support + general NRT info |

---

## 2. Screen Contract Table

| Screen | Purpose (1 Sentence) | Single Primary CTA | Secondary Actions (Max 2–3) | Visible Post-Action Feedback | Obvious Next Step |
|---|---|---|---|---|---|
| **Home (Immediate)** | Show live smoke-free duration, next milestone countdown, and immediate urge rescue | `"I'm Having a Craving"` (`sos`) | `"Start / view challenge"`, `"View next milestone"`, `"Record a slip"` | Global `ActionBanner` on any logged action | Complete today's check-in or active challenge |
| **Home (Gradual Reduction)** | Show remaining daily cigarette allowance and guide honest logging | `"Log a cigarette"` (`primary`) | `"I'm having a craving"`, `"View reduction plan"` | Banner with updated remaining allowance | Step down on schedule or switch to Smoke-Free |
| **Home (Maintenance)** | Reinforce long-term identity, longest streak, and relapse prevention | `"I'm Having a Craving"` (`sos`) | `"Review my progress"`, `"Personal reasons"` | Banner on check-in, craving, or milestone | Protect streak & review personal insights |
| **Progress** | Turn recorded data into insights, journal history, `₦` savings, and milestones | Segment-specific (`"Complete check-in"` / `"Add savings goal"` / `"Start challenge"`) | Segment switcher (`Insights · Journal · Savings · Health`), Journal filter chips | Confirmation banner on goal added/removed | Tap any journal item to edit or review patterns |
| **Craving SOS Tab** | Launch or resume craving intervention in one tap and review craving history | `"I'm Having a Craving"` *(or `"Resume active timer"`)* | `"Quick log past craving"`, `"Save personal reason"`, `"Support & NRT guide"` | Banner on reason saved or craving logged | Start SOS whenever an urge arises |
| **Activities Tab** | Connect daily accountability actions directly to levels, points, and lifetime badges | `"Complete today's check-in"` *(or `"Start a smoke-free challenge"`)* | `"View progress"` | Subtle haptic + gold celebration banner on new reward/badge | Complete remaining daily/weekly challenges |
| **Profile Tab** | Manage quitting strategy, reminders/quiet hours, theme, support info, and local data | `"Edit profile"` (`secondary` inside Plan card) | Reminder & quiet-hours toggles, Theme switcher, Export JSON, Reset | Inline toggle state + banner on save | Return to Home with updated plan |
| **Craving SOS Sanctuary** | Guide the user calmly through an acute urge with a persisted timer | `"Start timer"` → `"Confirm outcome"` → `"Save & finish"` | `"Pause / Resume"`, `"Exit safely"` | Experience summary + deduplicated points banner | Return safely to Home or log slip compassionately |
| **Lapse Recovery** | Reassure the user after a slip, show preserved progress, and restart momentum | `"Resume smoke-free right now"` (`primary`) | `"Switch to gradual reduction"`, `"Support & NRT guide"` | Banner confirming streak resumed + `+20 pts` recovery credit | Optional short starter challenge (`3h` / `24h`) |

---

## 3. Complete User Journeys (A–I)

### Journey A — New User Completing Onboarding
| Step | Screen | Purpose | Primary CTA | User Action | Data Recorded (SQLite) | Resulting Outcome |
|---|---|---|---|---|---|---|
| 1 | `/onboarding` (Welcome) | Communicate calm offline value | `"Get started"` | Taps Get started | None | Advances to Name step |
| 2 | `/onboarding` (Name) | Personalise greetings | `"Continue"` | Enters first name/nickname | Held in form state | Validates 1–40 chars; advances |
| 3 | `/onboarding` (Path) | Choose Immediate, Reduction, or Maintenance | `"Continue"` | Selects 1 of 3 cards | Held in form state | Shows reduction health note if `reduce` |
| 4 | `/onboarding` (Baseline) | Capture daily cigs, pack size, `₦` pack price | `"Continue"` | Enters numeric values | Held in form state | Validates bounds; computes `₦` preview |
| 5 | `/onboarding` (Date & Summary) | Confirm start/target date & savings estimate | `"Start my journey"` | Selects preset or date & taps Start | Upserts `user_profile`; seeds `reduction_target_history` (if reducing); awards `first_step` badge | `<Stack.Protected>` transitions cleanly to adaptive **Home** + welcome feedback banner |

### Journey B — User Quitting Immediately
| Step | Screen | Purpose | Primary CTA | User Action | Data Recorded (SQLite) | Resulting Outcome |
|---|---|---|---|---|---|---|
| 1 | Home (Immediate) | Orient user immediately | `"I'm Having a Craving"` | Views live duration, next milestone countdown (`"3h 10m to go"`), avoided cigs & `₦` saved | Reads `user_profile`, `smoke_logs`, `craving_logs`, `milestone_records` | Clear understanding of current stage |
| 2 | `/challenge-setup` | Pick first short-term focus | `"Start my smoke-free challenge"` | Picks `6 hours` or `24 hours` | Inserts `smoke_free_challenges` (`started_at`, `target_end_at`, `status='active'`) | Active challenge card appears on Home without touching main smoke-free clock |
| 3 | `/daily-checkin` | Build daily accountability | `"Save check-in"` | Answers 3 questions | Upserts `daily_checkins`; inserts `reward_ledger` (`+15 pts`) | Home displays today's goal + feedback banner |

### Journey C — User Gradually Reducing Cigarettes
| Step | Screen | Purpose | Primary CTA | User Action | Data Recorded (SQLite) | Resulting Outcome |
|---|---|---|---|---|---|---|
| 1 | Home (Reduction) | Show daily allowance & remaining count | `"Log a cigarette"` | Sees e.g. `3 of 8 logged · 5 remaining` | Reads `user_profile`, `reduction_target_history`, `smoke_logs` | Clear daily boundary |
| 2 | `/log-smoke` | Record cigarette quickly | `"Save entry"` | Confirms count (`1`), optional trigger/note | Inserts `smoke_logs` (`is_lapse = 0`) | Returns to Home; circular ring updates; banner shows remaining allowance |
| 3 | Progress → Reduction Plan | Track weekly step-down toward quit date | `"Step down to X/day"` or `"Switch to Smoke-Free mode"` | Accepts next weekly target or transitions to quitting | Inserts `reduction_target_history` or updates `user_profile.quit_mode = 'quit_now'` | Historical days keep their old targets; future days use new target |

### Journey D — User Experiencing a Craving
| Step | Screen | Purpose | Primary CTA | User Action | Data Recorded (SQLite) | Resulting Outcome |
|---|---|---|---|---|---|---|
| 1 | Home or Craving SOS Tab | 1-tap urge rescue | `"I'm Having a Craving"` | Taps SOS button | None | Opens full-screen Deep Forest `/craving-sos` |
| 2 | `/craving-sos` (Setup) | Name intensity, trigger, duration, coping | `"Start resistance timer"` | Picks intensity (`1–5`), trigger (1 of 10), duration (`5/10/15/30/60/Custom`), coping (1 of 8) | Upserts `active_craving_session` with UTC `started_at` | Enters active sanctuary |
| 3 | `/craving-sos` (Active) | Ride out urge calmly | `"I'm ready to confirm outcome"` | Follows `BreathingCircle` or coping prompt; may pause/resume or lock phone | Updates `paused_at` / `accumulated_paused_seconds` on pause/resume | Remaining time stays exact even if app closes or phone restarts |

### Journey E — User Successfully Completing a Craving Challenge
| Step | Screen | Purpose | Primary CTA | User Action | Data Recorded (SQLite) | Resulting Outcome |
|---|---|---|---|---|---|---|
| 1 | `/craving-sos` (Confirm) | Explicitly verify outcome (never auto-assumed) | `"Save & finish"` | Taps `"I resisted the craving"` + optional note | Inserts `craving_logs` (`resisted=1`, `coping_strategy`, `duration_seconds`, `target_duration_seconds`); deletes `active_craving_session`; inserts deduplicated `reward_ledger` entries (`craving_resisted` +20 pts, `breathing_completed` +10 pts if breathing used) | Shows calm **Experience Summary** + points/badge earned; returns to app with feedback banner; overall smoke-free clock untouched |

### Journey F — User Reaching a Smoke-Free Milestone
| Step | Screen | Purpose | Primary CTA | User Action | Data Recorded (SQLite) | Resulting Outcome |
|---|---|---|---|---|---|---|
| 1 | Home or Progress | Celebrate real milestone progress | `"View milestones"` / `"Start next challenge"` | Opens app after crossing e.g. `24 hours` or `7 days` | `TimersProvider` detects unrecorded milestone → `INSERT OR IGNORE` into `milestone_records` + deduplicated `reward_ledger` entry + `unlocked_achievements` | Subtle haptic + Muted Gold celebration banner; next milestone countdown automatically advances |

### Journey G — User Recording a Cigarette or Lapse (Smoke-Free Plan)
| Step | Screen | Purpose | Primary CTA | User Action | Data Recorded (SQLite) | Resulting Outcome |
|---|---|---|---|---|---|---|
| 1 | `/log-smoke` (or Craving SOS `"I smoked"`) | Honest, zero-shame recording | `"Record slip"` | Enters count, trigger, optional reflection | Atomic `recordLapseTransaction`: inserts `smoke_logs` (`is_lapse=1`), archives completed streak to `streak_history`, cancels active challenge, preserves `milestone_records` / `unlocked_achievements` / `reward_ledger` | Opens `/lapse-recovery` |
| 2 | `/lapse-recovery` | Reassure, show preserved progress, guide next step | `"Resume smoke-free right now"` | Reviews preserved streak/badges/savings & taps Resume (or Switch to Reduction) | Awards deduplicated `lapse_recovery` (+20 pts once/day); optionally starts a `3h`/`24h` starter challenge | Returns to Home with fresh current streak while Longest Previous Streak & Lifetime Achievements remain intact |

### Journey H — User Reviewing Weekly Progress
| Step | Screen | Purpose | Primary CTA | User Action | Data Recorded (SQLite) | Resulting Outcome |
|---|---|---|---|---|---|---|
| 1 | Progress → Insights | Understand weekly patterns & personal records | `"Review journal"` | Views personal records, 7-day & 4-week charts, and data-backed behavioural insights | Reads `smoke_logs`, `craving_logs`, `streak_history`, `milestone_records` | Actionable awareness (only when data thresholds are met) |
| 2 | Progress → Journal | Review reflections & past events | `"Complete today's check-in"` | Filters by `All / Check-ins / Cravings / Logs`; taps entry to edit | Reads `daily_checkins`, `craving_logs`, `smoke_logs` | Complete personal cessation journal |
| 3 | Progress → Savings | Review `₦` savings & goal progress | `"Add savings goal"` | Checks total/weekly/monthly/annualised `₦` savings & goals | Reads `savings_goals` + transparent baseline formula | Clear financial motivation |

### Journey I — Former Smoker Maintaining Achievements
| Step | Screen | Purpose | Primary CTA | User Action | Data Recorded (SQLite) | Resulting Outcome |
|---|---|---|---|---|---|---|
| 1 | Home (Maintenance) | Reinforce long-term identity & relapse prevention | `"I'm Having a Craving"` | Views overall duration, current streak vs longest previous streak, next long-term milestone, total `₦` saved | Reads `user_profile`, `streak_history`, `milestone_records`, `unlocked_achievements` | Calm confidence and immediate access to relapse-prevention tools if an unexpected trigger hits |

---

## 4. Cross-Screen UX & Persistence Standards

- **Validation UX:** Inline Soft Coral helper text under the specific invalid field; never lose user-typed input on error.
- **Feedback UX:** Every create, update, delete, check-in, or milestone action produces a non-blocking `ActionBanner` confirmation.
- **Offline Guarantee:** 100% of journeys A–I operate offline using local SQLite; all timers derive from persisted UTC timestamps refreshed on `AppState` `'active'`.
- **Health & Safety Guardrails:** Zero shame copy, zero unsupported medical guarantees, zero NRT dosage prescriptions, and clear distinction between gradual reduction and quitting completely.
