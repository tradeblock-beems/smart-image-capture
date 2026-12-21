# DOCMAP — Smart Capture Documentation Routing Index

**What this file is:** the one place every task starts when it's unclear
which prior knowledge applies. It exists to prevent a specific failure:
an agent investigates from scratch, reaches a plausible but wrong
answer, and acts on it confidently. A stuck agent is safe. A confidently
wrong one isn't. Maintained by `smartcapture-doc-keeper`.

**Step zero, before planning or executing any meaningful work:**
- **Branch A (known procedure):** your task matches a trigger cluster
  below → read the linked doc(s), then act.
- **Branch B (ambiguous or investigative):** nothing matches cleanly →
  do the "Start Here" sweep below before investigating fresh.

Entries are pointers, not summaries. Keep each row to 1–2 sentences;
detail lives in the linked doc. **Any change that adds, moves, or
deletes a doc must update this file in the same change.**

**Flags:** ⚠️ = touches Tradeblock production data or real users' photos
(calibrated paranoia) · 🕰️ = historical record, not current direction ·
❗ = doc known to contain false or stale claims (see Soul §03)

---

## Start Here — Ambiguous or Open-Ended Task

0. **"What should I work on / what's next / where are we?"** →
   `SMARTCAPTURE_SOUL_DOCUMENT.md` Orientation Block, §02 (the only
   roadmap), §04 Open Questions. Better: invoke `smartcapture-project-owner`.
1. **Scan every trigger cluster below** for keyword or domain overlap,
   not just an exact match.
2. **Check the Soul Doc §05 Decision Log**: has this been decided?
3. **Check `SMARTCAPTURE_CHANGES.md`** and `git log`: did something
   recently change here?
4. **Check `CLAUDE.md` → Known Gotchas** and `specs/` for prior learnings.
5. **State what you found** before proceeding: the doc you now have, or
   a plain statement that the sweep found nothing.

If the sweep turns up a real gap, flag it for `smartcapture-doc-keeper`
instead of quietly working around it.

---

## Domain: Product Direction & State

| Trigger cluster | Doc(s) |
|---|---|
| Vision, mission, what Smart Capture is / isn't, users, integrity constraints SC1–SC4, critical moments, tiers, risks R1–R6, decisions SC-D1–D6 | `PROJECT_CONTEXT_SMARTCAPTURE.md` (v0.1 draft, Soul Q1) |
| Current tier, focus, roadmap, what's built vs. validated, measured results, open questions, decision log | `SMARTCAPTURE_SOUL_DOCUMENT.md` |
| What changed recently and why; what to watch for | `SMARTCAPTURE_CHANGES.md` |
| Tradeblock personas (Collector, Reseller), parent IC#1–8, critical moments, calibrated paranoia, stakeholders | `../tradeblock-app/PROJECT_CONTEXT_TRADEBLOCK.md`; `../tradeblock-app/TRADEBLOCK_SOUL_DOCUMENT.md` |
| Native port kickoff, starting integration work in main-app, handoff package, port contract (steps → `files.type`, decision logic), what's measured, spike plan SP-1–SP-4, kickoff prompt ⚠️ | `docs/handoff/tradeblock-native-port-kickoff.md` (Q2 = C, 2026-12-17) |
| Getting Smart Capture into the Tradeblock app, in-context testing, integration options (WebView / web route / RN port / no-ML sequence), Tradeblock add-to-closet photo flow, `files.type` labels, upload pipeline, feature flag, dev/preview builds ⚠️ | `docs/planning/tradeblock-integration-readiness.md` (planning only; order lives in Soul §02, path is Soul Q2) |
| Original intent, object-agnostic SDK framing, locked ideation decisions, Face ID-style aspiration 🕰️ | `docs/ideation/sneaker-angle-capture-system.md` (framing superseded by SC-D6; §6 decisions still hold; its "Part C UX" is only a theme interface, so for real UX research see the research doc below) |

## Domain: Capture Flow & UX

| Trigger cluster | Doc(s) |
|---|---|
| Screens, user flow, landing, capture, review, retake, skip, success, onboarding, colors, animation | `specs/smart-capture-sdk-web-prototype.md` §2; `src/app/` |
| Capture state machine, auto-capture, consecutive frames, hold countdown, hold duration, manual fallback timer, manual-only mode, inference error counter | `src/core/capture/CaptureSession.ts`; spec §5.2; Soul §05 (manual-only is permanent per session) |
| Per-angle detection, angle score, classIndices, testRotations, rotated copies, side steps accept either side, toe box rotation, size-tag threshold | `specs/feat-recognition-tuning-round1.md`; `src/profiles/sneakers/sneaker.profile.ts`; `getAngleScore` in `CaptureSession.ts`; CLAUDE.md gotchas (EXIF, inner/outer) |
| Touch-up, auto-enhance, lighting fix, yellow/warm light, white balance, auto-levels, magic wand, touch-up step | `specs/feat-touch-up.md`; `src/core/enhance/autoEnhance.ts`; `src/lib/touchUp.ts`; `src/app/touch-up/page.tsx`; background research `docs/research/auto-enhance-photo-lighting.md` (partly superseded, see its note) |
| Black photo, blank frame, canvas memory (iOS), lens switching / view jumping, camera diagnostics (`cameraInfo`) | `specs/fix-round4-capture-reliability.md`; `isBlankFrame` + scratch canvases in `src/core/camera/frameUtils.ts`; CLAUDE.md gotchas |
| Auto-rotate, motion sensor, device orientation, upside-down photo, rotation lock, motion permission | `specs/feat-auto-rotate-motion.md`; `src/core/camera/deviceOrientation.ts`; `getSaveRotation` in `src/app/capture/page.tsx` |
| Rotate photo, upside-down size label, sideways photo fix on review | `rotateDataUrlClockwise` in `src/core/camera/frameUtils.ts`; review preview Rotate button (`src/app/review/page.tsx`) |
| Landscape capture, floating controls, cancel hold on rotate, svh frame size, camera stream size (`sourceSize`) | `specs/feat-landscape-capture.md` (incl. final Amendment); `src/app/capture/page.tsx` |
| Photo names (Tradeblock set), Outer/Inner sides, Shoe box front/back, silhouettes, skip optional angles, re-arm between same-class steps | `specs/feat-capture-guidance-refresh.md`; `sneaker.profile.ts` (angles); `public/profiles/sneakers/silhouettes/`; `needsRearm` in `CaptureSession.ts` |
| Capture frame (guide overlay), crop to frame, hold ring / countdown, silhouettes, progress bar, capture flash, haptics, theme, ARIA | `src/core/ui/overlays/` (`GuideOverlay`, `HoldRing`); `getCoverSourceRect` / `captureVideoRegion` in `src/core/camera/frameUtils.ts`; `src/core/ui/`; `src/core/hooks/useHaptics.ts`; `public/profiles/sneakers/silhouettes/` |
| Camera access, permissions, resolution, screenshot quality, react-webcam | `src/core/camera/CameraProvider.tsx`; spec §7.1 |
| Saving captures, localStorage, storage full, captures missing on review screen | `src/lib/storage.ts`; Soul §03 At Risk (quota errors swallowed) |
| Device test runs, Beems's test photos + notes, "check the latest run", share test run, export zip | Beems exports a zip from the review screen (`src/lib/testRun.ts`) and AirDrops it to `~/Downloads`. Run `scripts/import_test_run.sh` → `test-captures/<run-id>/` (gitignored), then read `run.md` and the JPEGs |
| Adding an angle, changing thresholds, profile config, new object type | `src/profiles/sneakers/sneaker.profile.ts`; `src/profiles/types.ts`; constitution SC4, SC-D2, SC-D5 |
| Auto-capture UX best practice: dwell ring vs confidence display, countdown, undo/retake chip, coaching hints, set-progress strip, fallback timing, accessibility, reduced motion, what to instrument | `docs/research/capture-technical-research-2026-12.md` §C (sourced, point-in-time); route design questions to `smartcapture-tech-expert` |

## Domain: ML Model & Inference

| Trigger cluster | Doc(s) |
|---|---|
| Wrong predictions, preprocessing, normalization, `[0,1]` vs `[-1,1]`, input size 224, label order | `CLAUDE.md` → Known Gotchas; `src/core/camera/frameUtils.ts`; `public/models/sneaker-angles/labels.json` |
| TFJS loading, WebGL backend, placeholder model, model registry, inference hook, latency | `src/core/ml/`; spec §4.3–4.4; constitution SC2 (no placeholder in user paths) |
| Accuracy, per-class metrics, confusion matrix, side-left vs side-right confusion, threshold 0.55, false positives | `models/evaluation_results.json`; Soul §02 Validation results + §03 At Risk; constitution R3, R5 |
| Replacing / swapping the model, new export | Constitution §11 "Model swap check"; `scripts/training/export_tfjs.py` (web), `export_tflite.py` + `parity_tflite.py` (native, golden parity) |
| Fixing side-angle accuracy, relabeling, cleanlab, architecture choice (MobileNetV4, MobileCLIP, DINOv2), calibration, temperature scaling, margin rule, open-set rejection, blur/exposure gates, fp16/int8, LiteRT, OTA model updates | `docs/research/capture-technical-research-2026-12.md` §A; `smartcapture-tech-expert` (diagnose before retraining: P1) |
| Native camera + ML in the Expo app: expo-camera limits, VisionCamera v5, frame processors, worklets, Nitro, react-native-fast-tflite, Core ML / GPU delegate, iOS haptics while camera active, WebView camera, dev/EAS build | `docs/research/capture-technical-research-2026-12.md` §B (version-sensitive, re-verify before acting); `smartcapture-tech-expert` P4 (spike checklist) |

## Domain: Training Pipeline & Data ⚠️

| Trigger cluster | Doc(s) |
|---|---|
| Fetch training images, GraphQL, media.tradeblock.us, photo types, `inner`/`outer` mapping ⚠️ | `scripts/fetch_sneaker_training_data.py`; `CLAUDE.md` → Unbreakable Rules + Known Gotchas (broken `.env` path, label mapping) |
| Dataset requirements, folder structure, image counts, class balance | `docs/data-requirements/sneaker-training-data-spec.md`; spec §4.5 |
| Preprocess (HEIC/WebP/DNG → JPEG), split, train, fine-tune, evaluate, export | `scripts/training/` (`requirements.txt` for deps); spec §10 Phase 2 🕰️ |

## Domain: Build, Deploy & Ops

| Trigger cluster | Doc(s) |
|---|---|
| Install, dev server, build, lint, HTTPS for camera, stale cache | `CLAUDE.md` → Commands; `/dev:fresh-start` |
| Railway, deploy, redeploy, live URL, healthcheck, production config, `.railwayignore` | Live URL and deploy method: Soul §02 V1; `railway.toml`; `.railwayignore` (root-anchored; keeps `training-data/` out); `next.config.mjs`. The project isn't git-connected, so `/deploy:push-and-check-railway` doesn't apply yet: redeploy with `railway up` (ask Beems first) |
| README setup instructions, benchmarks, config file paths ❗ | `README.md` contains false claims (Soul §03). Verify against code before trusting it. |

## Domain: Tradeblock Reference Material & Archive

| Trigger cluster | Doc(s) |
|---|---|
| Tradeblock business, strategy, data model, GraphQL/Prisma schema, SQL query patterns | Canonical: `../tradeblock-app/` (`../tradeblock-app/DOCMAP.md`). Local copies in `knowledge-blocks/` and `basic_capabilities/` may drift (Soul Q7). |
| Prototype build tasks (43, all `done`), task decomposition 🕰️ | `specs/smart-capture-sdk-web-prototype-tasks.md`; `.simple-task-master/` (gitignored tasks) |
| `spec-docs-examples/` 🕰️ | Untracked byte-identical copies of the ideation doc and tasks spec (Soul Q7) |

---

## Agents

| Agent | Role |
|---|---|
| `smartcapture-project-owner` | Session briefings, scoping against SC1–SC4 + parent IC, Soul Doc proposals |
| `smartcapture-doc-keeper` | This file's accuracy; where new knowledge lives |
| `smartcapture-tech-expert` | Recognition models, camera + ML integration, auto-capture mechanics, on-device measurement |

---

*DOCMAP v1.0, established 2026-12-04. Maintained by `smartcapture-doc-keeper`.*
