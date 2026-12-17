# Smart Capture → Tradeblock native app: kickoff package

**Status:** Handoff brief, 2026-12-17. Written in `smart-image-capture` at the end
of device-test rounds 1–4 (commit `c6a9fc62`).
**Decision it builds on:** Q2 answered by Beems on 2026-12-17: **native port (option C),
spike first.** Logged in Soul §05.
**Audience:** the first Claude session in `../tradeblock-app/` (main-app) that starts
the integration, and Beems.

> This doc packages context. It's not a roadmap: order lives in
> `SMARTCAPTURE_SOUL_DOCUMENT.md` §02. It points to the detailed docs instead of
> repeating them. Facts about Tradeblock code were read on 2026-12-17 at `main-app`
> `origin/dev` `1b2e2b8f5` (2026-12-14) and will go stale. Re-verify before acting.

---

## 0. Read order

1. **This file**, all of it.
2. `docs/planning/tradeblock-integration-readiness.md`:
   - §1 (how photos get into Tradeblock today: entry points, Photos step, upload, `files.type`, native constraints, flags);
   - §2 Option C;
   - §3 work breakdown, especially §3.3 contract, §3.4 S4/S8, §3.4b ML-1–ML-4 and §3.11 spikes SP-1–SP-7.

   §5 below lists what has changed since it was written.
3. `CLAUDE.md` → Known Gotchas. Model and capture traps, all learned the hard way.
4. `src/profiles/sneakers/sneaker.profile.ts` and `src/core/capture/CaptureSession.ts`.
   Together they're the behavior you're porting.
5. As needed:
   - `docs/research/capture-technical-research-2026-12.md` (native stack evidence);
   - `docs/research/auto-enhance-photo-lighting.md` §4 (touch-up on RN);
   - `specs/*.md` (why each behavior exists).

All paths are relative to `/Users/AstroLab/Developer/code-projects/smart-image-capture/`
unless prefixed `main-app/`.

---

## 1. What Smart Capture is now

A guided 9-photo capture for listing a pair, matching the Tradeblock app's photo set
and names:
- a classifier recognizes which view the camera sees;
- the photo is taken automatically once the right view is held steady;
- the user can always shoot manually (SC1, guide never gate).

The web prototype is live at https://smart-capture-production-e34264c6.up.railway.app.
Use it on a phone as the reference experience.

**Flow:**
1. Landing: Get Started asks for motion permission, then camera.
2. Capture: 9 steps.
3. Touch-up: lighting and color, before → after.
4. Review: retake, rotate, per-photo touch-up wand, notes, export.
5. Success.

The native port is about step 2 plus the hand-off into the Photos step. Touch-up and
review should map onto Tradeblock's existing review/Photos UI, not be copied whole.

---

## 2. The behavior contract to port

The pure logic is plain TypeScript with no DOM: `CaptureSession.ts` reducer + types and
the profile. It can be lifted almost as-is. Everything below is current behavior,
tuned on Beems's device runs.

### 2.1 Steps (profile order; Tradeblock `files.type` mapping proposed)

| # | Step id | Name shown | Model classes scored | Special | Proposed `files.type` |
|---|---|---|---|---|---|
| 1 | `top-down` | Top down | [0] top-down | | `top` |
| 2 | `sole` | Sole (Bottoms) | [1] sole | silhouette toes-down | `bottom` |
| 3 | `heel` | Heel (Back) | [2] heel | | `back` |
| 4 | `toe` | Toe box (Front) | [3] toe | also scores 90°/270° rotated copies, takes max | `front` |
| 5 | `outer-sides` | Outer sides | [4]+[5] summed | | `outer` |
| 6 | `inner-sides` | Inner sides | [4]+[5] summed | re-arm (shares classes with 5) | `inner` |
| 7 | `size-tag` | Size label | [6] | bar 0.8 | `sizeLabel` |
| 8 | `box-front` | Shoe box front | [7] box | optional, Skip | `boxFront` |
| 9 | `box-back` | Shoe box back | [7] box | optional, Skip, re-arm | `boxBack` |

- Every photo is of the **pair**: both shoes in frame.
- Sides are toes up with soles touching. The model can't tell inner from outer, so the
  step's instruction decides which side is which. Both side steps accept either side class.
- The vocabulary matches `files.type` as verified in readiness §1.5.
- Still open (Soul Q5): cover photo/order (Tradeblock's tile order starts with `outer`;
  ours starts with `top-down`, and Beems said keep our order for now), and the listing
  resolution floor.

### 2.2 Decision logic (`detection` in the profile)

- **Score:** sum of the step's classes on the softmax, max over test rotations.
- **Bar:** 0.55 by default; the size label uses 0.8.
- **Hold:** 3 consecutive frames at or above the bar start a **3 s hold countdown** (shown
  as a ring: progress, never a %, ML-3). 3 frames below the bar cancel it. The photo is
  taken when the countdown finishes. Rotating the device cancels the hold.
- **Re-arm:** a step sharing classes with the previous step (inner after outer, box back
  after box front) must first see 3 frames below the bar before it can arm.
- **Manual:** the shutter appears after 5 s (`manualCaptureDelay`). After 5 inference
  errors, the session goes manual-only for good. The error counter resets per step.
- **Blank-frame guard:** frames with mean luminance < 0.03 or std < 0.01 are never
  classified, and count as below the bar. A black auto-capture happened once on iPhone,
  cause unconfirmed.
- **Crop:** only the pixels inside the on-screen square frame are classified *and* saved.
  The frame is 88% of the width in portrait. The guide silhouette sits inset 6% inside it.
- **Rate:** the web runs about 15 fps of inference; the native plan throttles to 10–15 Hz.

### 2.3 Around the camera

- **Silhouettes:** `public/profiles/sneakers/silhouettes/*.svg`, 9 pair outlines drawn
  from real photos (heel and toe redrawn 2026-12-16). Plain SVG, so they port to
  `react-native-svg` directly.
- **Landscape:** floating controls over a full-width camera. On native this is a layout
  decision. Tradeblock's camera screen may be portrait-locked; check.
- **Auto-rotate at save:** the web reads gravity from `deviceorientation`, because Safari
  doesn't tag frames. **Natively this goes away:** VisionCamera photos carry orientation
  (and an `orientation` output), so no motion permission is needed. Verify that EXIF
  orientation is applied before upload (expo-image-manipulator).
- **Lens:** on iPhone, Safari opens the multi-lens virtual camera, which auto-switches
  lenses as distance changes. Beems saw this as the view "jumping" in landscape.
  Natively, pick the device deliberately (VisionCamera `getCameraDevice` with physical
  device types). The trade-off is close focus for the size label vs. stability.
- **Touch-up:**
  - `src/core/enhance/autoEnhance.ts` is pure TypeScript: a gains/levels/gamma estimate
    on a ≤300 px downsample, applied through lookup tables. It's on by default with a
    per-photo toggle, the original is always kept, and there's no listing badge (Q15).
  - **On RN:** port the param estimation as-is, and apply it as a Skia color matrix plus
    gamma (research doc §4). `@shopify/react-native-skia` is **not** in main-app today,
    so that would be a new native dependency.
  - This can follow the core port; it isn't needed for the spike.

---

## 3. What's measured and what isn't (SC2)

**Measured:**
- **Device runs by Beems** (exports in `test-captures/`, gitignored), all on iPhone
  Safari (iOS 18.x / Safari 26.6, 402×874 @3x), 2026-12-07:
  - run `20261207-125104`: 9/9 photos auto-captured, 0 manual; scores at capture 0.94–1.00;
  - earlier runs drove the round-1–3 fixes.
- **Round 4** (black-frame guard, before/after toggle, camera diagnostics) was deployed
  2026-12-07. Beems's later report: "starting to work pretty well". No export from it yet.
- **Offline:** 72.35% top-1 on 405 validation images (2025-12-22). Side classes are weak
  (F1 0.54 / 0.41), which is why the side steps accept either side class.

**Not measured, so don't quote numbers for these:**
- per-angle success rate and false-positive rate (R5);
- latency, fps, model load time;
- Android at all;
- any native-runtime behavior.

The spike produces the first native numbers. Record each with device, build and date.

---

## 4. Model facts the port depends on

- **Weights:** `models/sneaker_angles_model_v2.keras` (gitignored, local to Beems's
  machine). It's deployed to the web as a TFJS graph model, fp32, about 4.4 MB:
  `public/models/sneaker-angles/` (`metadata.json` has the provenance).
- **Architecture:** MobileNetV3-Small. Input `[1,224,224,3]` float32 RGB, **scaled to
  `[0,1]` (÷255)**; `[-1,1]` was a past bug. Output: 8 softmax classes, in the order of
  `labels.json`: `top-down, sole, heel, toe, side-left, side-right, size-tag, box`.
  The labels are model-internal; step ids differ. Don't rename them.
- **Native needs a `.tflite`:** Keras → fp16 `.tflite`, with golden-image parity (ML-1 /
  SP-5): same top-1 and max |Δp| ≤ 0.02 vs Keras on Beems's own photos, **never
  `training-data/`**.
  - The conversion happens in **this** repo, which has the Python training environment.
    It's the first SC-side task (§6).
  - For SP-3/SP-4, a quick unvalidated export is fine as long as it's labeled as such.
- **Preprocessing:** the web stretches the square crop to 224 (the crop is already
  square, so there's no aspect distortion). Native must also crop to the frame square
  first, then resize.
- **Known model debts** (fix at the next retrain, not in the port):
  - About half of the training images were fed sideways (EXIF ignored). That's why the
    toe step tests rotated copies.
  - The side labels are noisy.
  - Box is one class for both front and back.

---

## 5. What changed since the readiness doc (2026-12-04)

| Readiness item | Now |
|---|---|
| C2 sides | **Decided:** runtime merge (Q3 option a). Both side steps accept either side class, and the instruction assigns `outer`/`inner`. No retrain. |
| C3 box | **Decided:** two optional steps, box front and box back. |
| SC-D5 angle set | 7 required + 2 optional, with Tradeblock names. |
| ML-2 timing | Fixed: the stored photo is the frame from the hold's completion, cropped to the frame. The decision stack is now bar + 3 frames + 3 s hold + cancel + re-arm. Margin, top-1-flip and blur gates are still not built. |
| ML-3 ring | Done: a hold-progress ring, with no % in the UI or ARIA. |
| ML-4 cue | Flash + success animation on web; haptics on web Android only. Native still needs SP-6 for iOS haptics with the camera running. |
| V1/V2 | HTTPS deploy done. iPhone Safari full sessions done (Beems, informal). Android not yet. |
| Native versions (§1.6) | Unchanged at `1b2e2b8f5`: Expo ^54.0.13, RN 0.81.4, reanimated ~4.1.0, worklets 0.5.1, expo-camera ~17.0.8, no VisionCamera / TFLite / Skia. |

---

## 6. The plan: spike first

Order goes into Soul §02 (Complete roadmap, C0). Summary:

**Phase 0: native compatibility spike.** Throwaway branch in main-app; Beems approves
the branch.
- **SP-1, build:** VisionCamera 5.2.x + `-worklets`, `-resizer`, nitro-modules ≥0.37.2,
  nitro-image and fast-tflite 3.0.1 on Expo 54 / RN 0.81.4 with New Arch and static
  frameworks. Find the lowest worklets version that works; a bump from 0.5.1 to ≥0.8 is a
  main-app-wide change, so Beems decides.
- **SP-2, Android native libraries:** the `libtensorflowlite_jni.so` collision with
  expo-camera's ML Kit; 16 KB alignment; no `READ_MEDIA_*`.
- **SP-3, inference in `onFrame`:** at 10–15 Hz with no stalls or leaks over 10 minutes;
  p95 ≤ 50 ms on a mid-range Android.
- **SP-4, delegates:** Core ML on iOS and android-gpu on Android match CPU output.
- **Also if cheap:** SP-6 (iOS haptics with the camera running) and SP-7 (5-minute
  thermal check).
- **Exit:** pass/fail per spike recorded in `SMARTCAPTURE_CHANGES.md` with device, build
  and date. A fail on SP-1 or SP-2 comes back to Beems before anything else: the fallback
  is a custom native module or option A as a stopgap.

**In parallel, in this repo:** export the `.tflite` (fp16) and the golden set, and run
parity (ML-1/SP-5).

**Phase 1: port behind a flag**, only after Phase 0 passes.
- **Feature:** `client/packages/app/shared/features/smart-capture/`, next to `camera-screen/`.
- **Logic:** the profile + reducer ported as TS, plus the VisionCamera frame pipeline.
- **UI:** overlays in RN (guide SVGs, hold ring, step name and instruction, manual
  shutter, skip).
- **Hand-off:** captures go to the Photos step through the existing upload path
  (readiness §3.5 U1) with the mapped `files.type`.
- **Gating:** a dev-only flag first (readiness F4); the PostHog/GraphQL flag later (F1–F3).
- **SC1 escapes:** the manual shutter, library import and the existing free-form camera
  are always reachable.

**Phase 2: in-context test** on a dev or preview build: analytics events (readiness M1)
and Beems's runs.

**Decisions still owed** (Beems; Soul §04), none blocking Phase 0:
- Q5c cover photo/order and Q5d resolution floor;
- Q9 staging vs production for test writes;
- Q11 auto/manual provenance;
- Q12 bundle size;
- Q14 prior guided-step attempt (`camera-screen/constants.ts` `ShoePhotoVariant`);
- whether touch-up ships in v1 of the port.

---

## 7. Guardrails for work in main-app

Tradeblock's calibrated paranoia applies. **Each of these is an interrupt-the-human
action, approved per change by Beems:**
- new native dependencies;
- the worklets/reanimated bump;
- any EAS build beyond a dev client;
- any OTA;
- store submission;
- PostHog flag creation;
- backend deploys;
- anything that writes to production (closet items, `files` rows, public GCS objects);
- reading production data.

Also:
- Follow `main-app/CLAUDE.md` and `../tradeblock-app/DOCMAP.md` (that repo's rules win
  inside it).
- Don't change Tradeblock's parent triad docs directly; propose edits (Soul Q6).
- Smart Capture's own state (decisions, results, spike outcomes) is recorded **here**:
  Soul doc, CHANGES, this folder.
- Never copy `training-data/` or users' photos anywhere (SC3).
- Android must not declare `READ_MEDIA_IMAGES` (Play policy).
- Keep one owner for the camera permission strings (expo-camera's config plugin today;
  VisionCamera v5 has none).

---

## 8. Kickoff prompt

Paste this into a new Claude Code session started in
`/Users/AstroLab/Developer/code-projects/tradeblock-app/main-app`:

```text
We're starting the native integration of Smart Capture (ML-guided multi-angle sneaker
photo capture) into the Tradeblock Expo app. The decision is made: native port on
VisionCamera v5 + on-device TFLite (option C), spike first.

Before anything else:
1. Follow this repo's CLAUDE.md / DOCMAP step-zero rules.
2. Read the handoff package, in order:
   /Users/AstroLab/Developer/code-projects/smart-image-capture/docs/handoff/tradeblock-native-port-kickoff.md
   then the docs it lists in §0 (readiness doc §1–§3, Smart Capture CLAUDE.md gotchas,
   sneaker.profile.ts, CaptureSession.ts). The smart-image-capture repo is the source
   of truth for Smart Capture decisions and results; this repo is where the native
   code goes.
3. Re-verify the handoff's main-app facts (versions in client/apps/native-expo/package.json,
   camera-screen feature, upload path) against the current branch, and tell me what
   changed.

Then propose a plan for Phase 0 (spikes SP-1–SP-4, plus SP-6/SP-7 if cheap) on a
throwaway branch: the exact packages and versions, the branch name, what you'll build to
exercise each spike, and how we'll record pass/fail. Don't install native dependencies,
bump worklets/reanimated, run EAS builds, or touch PostHog/backend/production until I
approve each step.
```
