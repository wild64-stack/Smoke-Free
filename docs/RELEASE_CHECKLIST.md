# SmokeFree — Android Release Checklist (`v1.1.0` / `versionCode: 2`)

## 1. Identity & Version Verification

- [x] **Application ID preserved:** `com.smokefree.app` (matches installed `v1.0.0` build).
- [x] **Version incremented:** `version: "1.1.0"`, `android.versionCode: 2` in `app.json`.
- [x] **EAS Project & Keystore:** Linked to `@rabbit_fox/SmokeFree` (`projectId: 5565cdf5-2808-4f29-b00c-705227f46470`) with remote Android signing keystore configured.
- [x] **Expo SDK 58 Compatibility Pins:** `package.json` `overrides` pin `react-native-worklets: 0.13.3` and `react-native-reanimated: 4.7.1`; no top-level `splash` key in `app.json`.

## 2. Database & Upgrade Safety

- [x] **Append-only migrations (`v1 → v11`):** Zero destructive table drops or column removals.
- [x] **In-place upgrade tested (`v6 → v11`):** Verified via `src/db/__tests__/migrationIntegrity.test.ts` with populated v1.0.0 records preserved intact.
- [x] **Full 15-table export & atomic reset:** Verified via `src/db/__tests__/endToEndJourneys.test.ts`.

## 3. UI/UX, Accessibility & Safety Audit (Phase 12)

- [x] **Colour & Contrast:** Zero hardcoded hex colours in screens/components; calibrated Light & Dark mode theme tokens (`WCAG AA`).
- [x] **Typography & Numerals:** Inter 4-weight subset (`400/500/600/700`) with `tabular-nums` on dynamic counters and financial figures.
- [x] **Touch Targets & Narrow Screens (`360dp`):** Minimum `48dp` targets (or `hitSlop` on compact chips), single-line font scaling on `Button`, `StatCard`, and `SegmentedControl` to prevent clipping.
- [x] **Reduced Motion:** `CircularProgress` and `BreathingCircle` respect `AccessibilityInfo.isReduceMotionEnabled()`.
- [x] **Health & Behavioural Safeguards:** Non-judgmental language throughout, compassionate lapse recovery preserving lifetime achievements, transparent savings baseline, no unsupported medical claims or NRT dosage prescriptions.

## 4. Automated Release Gate

- [x] `npm run typecheck` — 0 errors
- [x] `npm run lint` — 0 errors, 0 warnings
- [x] `npm test -- --ci` — 27 / 27 suites, 117 / 117 tests passing
- [x] `npx expo-doctor` — 20 / 20 checks passing
- [x] `npx expo export --platform android` — clean Hermes `.hbc` production bundle

## 5. Build & Install Instructions (In-Place Upgrade on Android)

Run from `c:\Users\USER\Documents\SmokeFree` in PowerShell:

```powershell
npx.cmd eas-cli build -p android --profile preview
```

Once EAS finishes building:
1. Download the generated `.apk` link on your Android device (or scan the QR code shown by EAS).
2. Tap the downloaded APK and choose **Update** (do **not** uninstall `v1.0.0` first).
3. Open SmokeFree — SQLite will automatically migrate your existing v6 data to v11 on launch with all records intact.
4. Walk through the physical-device QA checklist in `docs/QA_REPORT.md`.
