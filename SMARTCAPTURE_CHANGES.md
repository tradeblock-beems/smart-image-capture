# Smart Capture Changes Log

> Newest first. One entry per meaningful change: what changed, why, and
> what to watch for. Be literal about status: "built, not verified" is
> different from "verified." Current state lives in
> `SMARTCAPTURE_SOUL_DOCUMENT.md`; this file is the history.
>
> Entry format:
> ```
> ## YYYY-MM-DD — Short title (status: e.g. BUILT, not verified / VERIFIED / DOCS ONLY)
> ### Changed
> - file: what changed
> ### Why
> ### Watch for
> ```

---

## 2026-12-21 — fp16 `.tflite` export + offline golden parity, ML-1 / SP-5 offline half (status: VERIFIED offline)

### Changed
- New `scripts/training/export_tflite.py`: Keras → `keras.Model.export` (SavedModel) → `TFLiteConverter.from_saved_model`, fp16 weights (`--fp32` option, `from_keras_model` fallback). Output is in its own folder because `export_tfjs.py` rmtree's `public/models/sneaker-angles/`.
- New `public/models/sneaker-angles-tflite/sneaker_angles_v2_fp16.tflite` (2.26 MB) + `metadata.json` (source SHA-256, TF 2.19.1 / Keras 3.16.0, input `[1,224,224,3]` float32 `[0,1]`, labels in `labels.json` order).
- New `scripts/training/parity_tflite.py`: Keras vs TFLite interpreter on the identical array (bilinear resize to 224, RGB, ÷255); asserts label order vs `labels.json` and the profile's `classIndices`.
- Plan: main-app workspace `specs/closet-add-redesign/phases/p0-smart-capture-spike-c0-lean.md` (Track 2).

### Result (Mac CPU, Python 3.12.11 isolated venv in the session scratchpad, 2026-12-21)
- Golden set: Beems's own run exports `test-captures/20261207-114959`, `-115359`, `-125104` (n = 23; `enhance-preview/` composites excluded; never `training-data/`). Below the 30–50 target; Beems accepted 23 for C0 (2026-12-21).
- **PASS:** 0/23 top-1 mismatches, max |Δp| = 0.0094 (bar 0.02). Label order matches `labels.json` and every profile step. Raw JSON: `test-captures/parity-2026-12-21-fp16.json` (gitignored).

### Why
- C0 needs a native model file with proven parity before SP-3/SP-4 run on device, and before any model-gated write in B1.

### Watch for
- This is the offline half only. The on-device leg (same photos through each native engine) is B1's, before model-gated writes.
- Unrelated to parity but visible in the run: all 3 toe photos are classified heel / top-down by *both* engines on the upright image. That matches the known sideways-training debt (the web scores 90°/270° copies for toe). The native port needs the rotated copies too (batch-of-3 latency is measured in SP-3).

---

## 2026-12-17 — Q2 decided (native port, spike first); handoff package for main-app

### Changed
- New `docs/handoff/tradeblock-native-port-kickoff.md`:
  - read order;
  - the behavior contract to port, with a step → `files.type` table;
  - measured vs not measured;
  - model facts;
  - what changed since the readiness doc;
  - the spike-first plan;
  - guardrails;
  - a paste-ready kickoff prompt for a session in main-app.
- **Soul:**
  - orientation updated;
  - V2 iPhone and V4 Q2 checked;
  - new C0 (spike) milestone;
  - Q2 closed;
  - decision row.
- **Constitution:** SC-D1 and SC-D4 carry 2026-12-17 amendment notes.
- **Readiness doc:** an update banner pointing to the handoff.
- **DOCMAP:** a row for the handoff.
- Committed `c6a9fc62` (rounds 1–4 + guides) and redeployed; the new heel guide is verified live.

### Why
Beems chose the native path and wants to start integration from the Tradeblock repo.

### Verified
main-app facts were re-read at `origin/dev` `1b2e2b8f5` (2026-12-14), read-only. The native versions are unchanged from the readiness doc. No VisionCamera, TFLite or Skia is present.

---

## 2026-12-16 — Wider, shorter Heel (Back) and Toe box (Front) guides (DEPLOYED 2026-12-17)

### Changed
- `public/profiles/sneakers/silhouettes/heel.svg` and `toe.svg` redrawn.
  - **Heel:** each shoe is now nearly rectangular, about 82 of 200 units wide (was 85 at the base, tapering to about 38 at the top). The top is a gentle collar with a heel tab at y≈49, where it used to come to a point at y≈20.
  - **Toe box:** a wider toe box, and the lace/tongue area is about 42 units wide with a rounded top at y≈50 (it was about 32 wide and pointed at y≈26).
  - Both pairs use one `<use>`-mirrored shape.

### Why
Beems: the front and back guides were much narrower and taller than an average sneaker. Overlaid on his run photos (Jordan 3 and Jordan 5), the old shapes tapered to a point where real collars and tongues stay wide.

### Verified
Rendered over his heel and toe photos from runs 20261207-114959, -115359 and -125104 at the app's 6% inset. The new outlines follow the heel counter and toe box. These high-tops still rise above the outline, which is expected for an average-height guide.

---

## 2026-12-07 — Round 4 fixes: before/after toggle, black auto-capture guard, camera diagnostics (DEPLOYED 2026-12-07, not verified on device)

Spec: `specs/fix-round4-capture-reliability.md`, validated with minor changes, applied.

### Changed
- **Touch-up step:** an "Original | Touch-up" segmented toggle (radiogroup) appears after the reveal. It's preview only; the buttons still save the choice.
- **`frameUtils.ts`:**
  - shared scratch canvases (`willReadFrequently`, transform reset each use) in `captureVideoRegion`, `resizeImageData` and `rotateImageData`, instead of a new canvas per frame;
  - `rotateDataUrlClockwise` now reuses `rotateImageData`;
  - new `isBlankFrame` (32×32 grid, Rec.601).
- **Hook:**
  - blank frames skip inference and dispatch confidence 0, so they can't start a hold and 3 cancel one;
  - per-angle blank counter;
  - new `canAcceptFrame()`; the page grabs a frame only when it will be used.
- **Diagnostics:**
  - `CapturedImage` gains `blankFramesSkipped`, `blankAlphaZero` (undrawn vs dark) and `cameraInfo` (track label, settings, available cameras);
  - all in the export.
- **CLAUDE.md gotchas:** canvases, blank frames, the multi-lens camera.

### Why
Beems after the round-3 deploy:
- with touch-up there was no way to compare again after the reveal;
- one "auto-captured" photo was black;
- landscape view "jumped as if re-centering". The app doesn't re-center, and react-webcam doesn't restart the stream (it compares constraints as JSON). The leading hypothesis is iPhone lens auto-switching.

### Verified (local production build, 2026-12-07)
- `isBlankFrame` 6/6: undrawn, black and uniform are blank; Beems's dark size label, gum sole and box are not.
- **Toggle:** overlay opacity 1 → 0 → 1; the choice still saves.
- **Black fake camera + real model, 15 s:** no capture, no fallback to manual-only, no errors.
- **Canvases:** 3 created in total, flat between 4 s and 14 s of the frame loop.
- **Regression:**
  - real model; toe-step batched inference;
  - auto-rotate pixel checks (1.5 / 1.4);
  - layouts; touch-up flow; export (now with blank and camera lines);
  - reducer checks 33/33.

**Not verified:**
- whether the black photo's cause was stalled frames or something else (the next export's `blankAlphaZero` tells);
- lens switching (the next export's `cameraInfo` shows the camera type).

---

## 2026-12-07 — Round 3 bundle: touch-up, motion auto-rotate, landscape floating controls (DEPLOYED 2026-12-07, not verified on device)

Specs, each validated, re-validated after fixing its major findings, and built after the second pass came back minor:
- `specs/feat-touch-up.md`
- `specs/feat-auto-rotate-motion.md`
- `specs/feat-landscape-capture.md` (final Amendment)

### Changed
- **Touch-up:**
  - `src/core/enhance/autoEnhance.ts`:
    - white balance from low-saturation pixels (cutoff 0.35, Shades-of-Gray p 6, capped 0.8–1.25, blended at 0.7);
    - capped luminance levels;
    - brighten-only gamma;
    - applied through lookup tables.
  - `src/lib/touchUp.ts`: renders from a ≤300 px estimate, with an in-memory cache keyed by image fingerprint.
  - New `/touch-up` step after capture, shown only when the choice is unset: originals, then a crossfade, then "Use touch-ups" (default) / "Keep originals". It falls back to originals on a 6 s timeout or an error, and is skipped when nothing changes noticeably.
  - **Review:**
    - wand toggle per tile (sibling button) and in the preview;
    - tiles and preview show the final version;
    - Share is disabled until renders are ready (user activation).
  - Success-page downloads use the final versions.
  - **Export:** final photos, plus `NN-angle.original.jpg` for touched-up ones, the choice and per-photo params.
  - **Storage:** `smart-capture-touchup` = `{choice, overrides}`, cleared with captures; `addCapture` drops a retaken photo's override; a retake keeps the choice and skips the step.
- **Auto-rotate:**
  - `src/core/camera/deviceOrientation.ts`: `requestMotionPermission`, plus `rotationFromEuler` (W3C beta/gamma → gravity → quarter turn, with hysteresis; null near flat) and `useDeviceRotation`.
  - Get Started asks for motion access synchronously in the tap, before the camera.
  - The hook rotates frames at save via `getSaveRotation`: 0 when the page is landscape, the device rotation in portrait. Applies to auto and manual capture; a failed rotation saves unrotated.
  - New `rotateImageData`.
  - `CapturedImage` gains `autoRotated`, `orientationReading` and `sourceSize`, all exported for device tests.
- **Landscape:**
  - no side column; the camera is full-bleed;
  - the frame is centered at `min(90svh, calc(100vw - 27.5rem))`;
  - pills: progress plus banner (top-left), name plus instruction (bottom-left), actions (right);
  - "Hold steady" sits inside the frame;
  - the ProgressBar count is hidden in landscape.
- **Docs:**
  - Soul Q15 (badge for touched-up photos: not now);
  - Soul decision row (touch-up default-on overrides the research doc);
  - superseded-in-part note on the research doc;
  - DOCMAP rows;
  - CLAUDE.md overview.

### Why
Beems after device test round 3:
- the size label always comes out upside down;
- landscape wasted 40% of the screen;
- he wants an iOS-style auto touch-up offered once, after capture, defaulted on with a visible before and after.

### Verified (local production build, 2026-12-07)
- **Touch-up algorithm:**
  - TypeScript gains match the Python prototype within 0.002 on three of Beems's photos;
  - synthetic checks pass: a warm gray cast is reduced by more than half, a saturated single color is left alone, bright photos are never darkened, dark photos are brightened, identity params change nothing;
  - the gum sole keeps its color (R ×0.96, B ×1.05);
  - **iteration notes:** a 0.25 cutoff missed yellow casts, and a two-pass variant re-grayed the gum sole.
- **Touch-up flow** (Beems's run-3 photos loaded in):
  - before → after → ask;
  - 9/9 wands on;
  - a toggle survives a reload;
  - export has `.original.jpg` for exactly the 8 touched-up photos;
  - retake → review; fresh run → touch-up step.
- **Auto-rotate:**
  - 9/9 math checks, including (0, 90) → 90 and (0, −90) → 270;
  - end to end with a static fake camera:
    - upside down → rotated 180 (pixel difference 1.5 vs 75 unrotated);
    - locked landscape → 90 (1.4);
    - page landscape → 0;
    - flat or no sensor → 0.
- **Landscape:** at 844×390, 756×340 and 667×375, the frame is centered, no pill overlaps it or another pill, and nothing is off-screen. Portrait is unchanged (343 px).
- **Regression:** real model loads; the toe step runs batched inference with no errors; the export notes flow passes; reducer checks 33/33.
- **Measurement on record (SC2):** Beems's size-label photos scored 0.94–0.99 at 0°/90°/270° (offline Keras, 2026-12-07). That's why the model input isn't rotated.

**Not verified:**
- iOS prompts (motion then camera, both granted?);
- iOS `deviceorientation` values in the size-label pose (the flat cutoff may need tuning, using the exported readings);
- touch-up on yellow-lit listing photos (parameters still untuned);
- landscape stream resolution (now recorded as `sourceSize`).

### Watch for
- **Small screens:** on an iPhone SE in landscape the frame is 227 px.
- **Skipping Get Started:** opening `/capture` directly gives no auto-rotate.

---

## 2026-12-07 — Round 2 tweaks: sneaker-native names, Bottoms toes-down, Rotate on review (DEPLOYED 2026-12-07, not verified on device)

### Changed
- **Names:** Sole (Bottoms), Heel (Back), Toe box (Front). Sneaker terms come first, with Tradeblock's simpler label in parentheses.
- **Bottoms:** the silhouette and instruction now point toes down (silhouette flipped vertically). Other silhouettes stay toe-up.
- **Rotate ↻ on the review preview:**
  - turns a photo 90° clockwise via new `rotateDataUrlClockwise` in `frameUtils.ts`;
  - saved to storage, so the rotation carries into the test-run export.
- **Research doc** (not built): `docs/research/auto-enhance-photo-lighting.md`, plus a DOCMAP row.
- The guidance spec has an amendment section recording these.

### Why
- **Device test round 2** (`test-captures/20261207-125104`):
  - 9/9 auto-captured;
  - re-arm worked: box back shows the opposite end;
  - the size label is upside down, because the phone goes into the shoe upside down.
- **Beems asked** for the naming and the Bottoms orientation.

### Verified (local production build)
- Review tiles show the new names.
- Your real upside-down label, rotated twice, exports matching the original turned 180°. The mean pixel difference is 0.83 against the rotated original, versus 73.8 against the unrotated one.

### Watch for
- **Re-encoding:** each rotate re-encodes the JPEG at 0.92.
- **Not auto-rotated yet:** see the auto-rotate options in the reply to Beems.
- **Box back saved at 643 px**, not 950. Possibly shot in landscape; unconfirmed.

---

## 2026-12-07 — Tradeblock photo set + pair silhouettes + re-arm (DEPLOYED 2026-12-07, not verified on device)

Spec: `specs/feat-capture-guidance-refresh.md`. Validated with two major findings, both resolved:
- **Side class mapping:** no longer matters, since both side steps accept either side class (recognition spec).
- **Re-arm:** Beems chose re-arm.

### Changed
- **`sneaker.profile.ts`:** 9 steps, order unchanged, named as in the Tradeblock app:
  - Top down, Bottoms, Back, Front, Outer sides, Inner sides, Size label, Shoe box front, Shoe box back;
  - ids `side-left`/`side-right` → `outer-sides`/`inner-sides`, and `box` → `box-front`/`box-back` (both optional, class 7);
  - new instructions;
  - model labels unchanged.
- **Flow (`CaptureSession.ts`):**
  - `NEXT_ANGLE` completes only after the last step; previously it ended once the required steps were done, so Box was unreachable;
  - shared `enterAngle` helper;
  - new `needsRearm`, with `awaitingRearm`/`rearmFramesBelow` state: a step that shares classes with the previous step waits for 3 frames below the bar before it can lock.
- **Skip:**
  - `skipAngle` uses `dispatchTracked` and is ignored mid-capture;
  - `canSkip` is exposed; a Skip button shows on optional steps.
- **Silhouettes:**
  - 9 new SVGs, all showing the pair (top down and bottoms toe-up; sides vertical, toes up, soles touching), sized against Beems's photos;
  - removed `side-left.svg`, `side-right.svg`, `box.svg`;
  - `GuideOverlay` silhouette inset 12% → 6%.
- **Landing copy:** "7 essential photos + 2 optional box shots".
- **Comments:** unmeasured accuracy figures ("72%", "~60%/>85%") removed from code comments (SC2).

### Why
Beems's device test round 1:
- left/right is perspective-dependent;
- the silhouettes didn't match the viewfinder (e.g. one shoe for the toe box);
- Box never appeared;
- and the Tradeblock app is the target.

### Verified (local production build, 2026-12-07)
- **Reducer checks:** 33/33, including completion, re-arm set/hold/clear/interrupt, skip on required vs optional, and go back.
- **Browser, blocked model:**
  - all 9 steps appear in order with the new names;
  - Skip shows only on the two box steps;
  - skipping both reaches review at 7/9 with 2 "Optional" tiles;
  - capturing all reaches 9/9;
  - export filenames `05-outer-sides.jpg` … `09-box-back.jpg`.
- **Regression:**
  - real model runs ("Looking for Top down");
  - portrait and landscape layouts unchanged;
  - export notes flow passes.
- **Silhouettes** overlaid on Beems's photos (scratchpad contact sheet).

**Not verified:**
- re-arm on device (does flipping the shoes or turning the box drop the score enough?);
- silhouette sign-off on device.

### Watch for
- **Re-arm never clearing:** if the score stays high while the subject turns, that step falls back to Capture Anyway after 5 s.
- **Retake:** still a full re-run. Real single-angle retake would need to return to review, not walk forward.

---

## 2026-12-07 — Recognition tuning + landscape capture (DEPLOYED 2026-12-07, not verified on device)

Specs: `specs/feat-recognition-tuning-round1.md` and `specs/feat-landscape-capture.md`. Both were validated by independent reviewers (minor changes, applied). `specs/feat-capture-guidance-refresh.md` is validated but **not built**: a re-arm decision is pending with Beems.

### Changed
- **Per-angle detection** (`src/profiles/types.ts`, `sneaker.profile.ts`):
  - `classIndex` → `classIndices` (summed), plus optional `testRotations` and `confidenceThreshold`.
  - Both side steps use `[4, 5]`; toe box uses `testRotations: [90, 270]`; size tag uses `confidenceThreshold: 0.8`.
- **Inference:**
  - `TFJSAdapter.predict(imageData, rotations)` classifies the upright frame plus rotated copies in one batch (`tf.tidy`), returning one vector per orientation.
  - `load()` also warms up a batch of 3.
  - `useInference` exposes `probabilitiesByRotation`.
- **Capture:**
  - new `getAngleScore` / `getAngleThreshold`; the reducer uses the current angle's bar.
  - `processFrame` records the angle before inference and drops results if the angle changed.
  - new busy guard (`inFlightRef`), so frames don't pile up.
- **Landscape:**
  - the capture screen is a grid: portrait unchanged; landscape puts the frame on the left (`min(86svh, 58vw)`) and progress, banner, name, instructions and buttons in a right column;
  - new `CANCEL_HOLD` action, dispatched on orientation change;
  - `getCoverSourceRect` keeps the crop square and inside the video when the frame spills past it.
- `testRun.ts`: the score line now reads "angle score", with a legend; the JSON key is unchanged.

### Why
Device test round 1 (`test-captures/20261207-114959`, `test-captures/20261207-115359`):
- **Right side** never auto-captured.
- **Toe box** only worked in landscape, because the model scores upright toe boxes as heel: 0.90 vs toe 0.08.
- **Size label** triggered on the shoe interior.

Beems also wants landscape to be a supported choice.

### Verified (local production build, 2026-12-07)
- **Reducer and pure-function checks:** 20/20 (scratchpad `holdtest`).
- **Real graph model through the compiled adapter (Node, CPU):**
  - run-1 toe photo: upright toe 0.08, rotated 0.75 / 0.75, so the toe step scores 0.75;
  - run-1 right-side photo: sides sum to 0.98;
  - the batched upright result is identical to the single call;
  - no tensor growth over 50 batched calls.
- **Browser, real model:** reached the toe step and ran batched inference for 8 s with no errors and no fallback to manual-only.
- **Browser, blocked model:** manual-only still works.
- **Layout:**
  - portrait frame 343 px (unchanged);
  - landscape 844×390 frame 335 px, inside the viewport, with no overlap with the title or button;
  - square crops in both orientations;
  - rotating mid-run gave no errors.

**Not verified:**
- device behavior (toe box in portrait, side steps, the size-label bar);
- the iOS camera stream rotating with the page;
- frame rate on the toe step (3× inference).

### Watch for
- **Size label at 0.8:** revert if a clearly framed label takes more than a few seconds to start the countdown; raise it if interiors still trigger.
- **Duplicates:** the same side can be captured twice (accepted).
- **Rotation lock:** with the iOS rotation lock on, the page can't rotate (open question in the landscape spec).

---

## 2026-12-07 — Test-run export: per-photo notes + share zip from the review screen (DEPLOYED 2026-12-07, not verified on device)

### Changed
- `src/app/review/page.tsx`:
  - Tapping a photo opens it large with a note box. Tiles with a note show a "Note" badge.
  - "Notes on this run" box and a **Share test run** button.
  - Removed the leftover "Average confidence %" row (ML-3; the other % displays were removed 2026-12-04).
- `src/lib/storage.ts`: notes live under `smart-capture-notes` (per angle, plus `_run`) and are cleared with the captures.
- `src/lib/testRun.ts` (new):
  - Builds `smart-capture-run-<YYYYMMDD-HHMMSS>.zip` containing `NN-<angle>.jpg`, `run.md` (readable) and `run.json`.
  - Per photo: auto/manual, time, pixel size, raw target-angle model score and the note. Per run: device user agent, screen, missing angles, run note.
  - Hands the zip to the OS share sheet (AirDrop) when the browser can share files; otherwise downloads it. Nothing is uploaded (SC3).
- `src/app/capture/page.tsx`: a fresh run now clears the previous run's photos and notes; a retake from review keeps them. Before this, runs merged in storage.
- `scripts/import_test_run.sh` (new): unzips the newest `~/Downloads/smart-capture-run-*.zip` (or a given path) into `test-captures/<run-id>/`.
- `test-captures/` is gitignored and Railway-ignored.
- Dependency: `fflate@0.8.2` (zip).

### Why
Beems wants Claude to see each device test's photos alongside his in-context notes, without describing them separately or matching photos to comments by hand.

### Verified
Headless Chromium, 390×844, model blocked (manual-only), local production build:
- 7 photos round-trip (Box is optional and was listed as missing).
- Notes survive a reload.
- A stale run note was cleared on the fresh run.
- The zip downloaded and unpacked; the images are readable.

The same check passed on the live Railway site after the 2026-12-07 redeploy.

The share-sheet/AirDrop path (iOS Safari) isn't verified: headless Chromium has no file sharing, so it took the download fallback.

### Watch for
- iOS share sheet: whether AirDrop of the zip lands in `~/Downloads` as expected.
  - `share()` must run inside the tap's user activation, so photo sizes are measured
    when the review screen loads (`measureCaptures`) and the zip is built synchronously
    on tap. Don't add awaits before `share()`.
  - If Safari still refuses, the code falls back to a download (Files app).
- Android Chrome's Web Share rejects zip files, so it downloads instead.
- Retake still reruns all 8 angles rather than jumping to one (pre-existing; `retakeAngle` was never read by the capture page).
- The "model score" is raw model output, not a calibrated confidence. For manual captures it's the last score seen, 0 if the model wasn't running.

---

## 2026-12-06 — Capture frame = capture area; 3 s hold countdown before auto-capture (DEPLOYED 2026-12-06, not verified on device)

### Changed
- **The capture frame is the capture area.**
  - `GuideOverlay` is now a square frame at `min(88vw, 56vh)`, with corner brackets
    and a faint silhouette; the corners turn green while holding.
  - `frameUtils.ts`: new `getCoverSourceRect` maps the on-screen frame to video pixels
    for an `object-fit: cover` video, and `captureVideoRegion` grabs that region at
    native resolution.
  - The frame loop (model input), auto-capture and manual capture all use that crop.
    Manual capture falls back to `getScreenshot` only if the region can't be read.
  - The camera now requests 1920×1080 (was 1280×720), so cropped photos keep their
    resolution.
- **Hold countdown.**
  - `UPDATE_DETECTION` carries a `performance.now()` timestamp.
  - 3 frames at threshold put the state into `locked`, which now means *holding*, with
    `holdStartedAt` and `framesBelow`. While holding, 1–2 frames below threshold are
    tolerated and 3 cancel the hold. Re-acquiring restarts the countdown.
  - New profile setting `detection.holdDuration: 3` (seconds). New `getHoldProgress()`
    is shared by the hook (capture decision) and the page (countdown display).
  - Capture fires on the first frame that's at threshold after the hold completes, and
    stores that classified frame.
  - The unused `LOCK_CAPTURE` action was removed.
- **ML-3 completed.**
  - `ConfidenceRing` was deleted and replaced by `HoldRing`, a countdown ring with
    3-2-1 that fills with hold time, never with confidence.
  - "Hold steady" text appears under the frame. The screen-reader text is "X found.
    Hold steady to capture" or "Looking for X".
  - `getConfidenceColor` and `DEFAULT_CONFIDENCE_THRESHOLD` in `src/lib/utils.ts`
    were removed, since nothing used them any more.
- Docs: CLAUDE.md overview, DOCMAP capture rows, constitution glossary (Auto-capture,
  Hold ring, Capture frame), Soul §03 (ring entry removed) and §05 (decision row).

### Why
Beems's first device test (2026-12-06): auto-capture fired before he'd finished
framing, and the guide outline didn't correspond to the photo (it was a fixed 200 px
image; the saved photo was the whole camera frame, which `object-cover` partly hides).

### Verified
- Hold logic: 9/9 scripted checks against the compiled reducer.
  - The hold starts on the 3rd frame at threshold, and progress is 0.5 at +1.5 s.
  - A 2-frame dip keeps the hold; a 3-frame dip cancels it.
  - Re-acquiring restarts the countdown from the new time.
- Layout: headless Chromium at a 390×844 phone viewport with a fake camera.
  - The frame is 343 px, 88% of the width.
  - A manual capture saved a square photo exactly matching the frame's crop.
  - No console errors.
- Regression: with the real model, detection runs; with the model blocked, the app
  goes manual-only and manual capture advances. Build and lint pass.
- Live URL after redeploy (`railway up`, Beems-approved): the real model loads; the
  simulated camera got 1920×1080, the frame is 88% of a 390 px viewport, and the manual
  crop saved at 439×439 px.

### Watch for
- **The model input changed.** The model used to see the whole frame squashed to
  224×224; it now sees the square crop, with no aspect distortion. That's likely
  closer to training (listing photos framed on the shoe), but it hasn't been measured.
  V3 numbers must be recorded on this pipeline. Relevant to ML-1 / SP-9 (work map
  §3.4b, §3.11).
- The 3 s countdown and the auto-capture itself haven't been run with a real shoe.
  Check whether a 2–3 frame tolerance (≈0.13–0.2 s at 15 fps) is too strict when
  holding by hand. On slower phones the frame rate is lower, so the tolerance is
  longer in time.
- Photo resolution depends on what the phone grants for 1080p. On a 1080-wide
  portrait stream it's roughly a 950 px square (inferred, not measured). Larger
  photos are also bigger in localStorage (Soul §03 quota risk).

---

## 2026-12-04 — First Railway deploy (DEPLOYED; verified in headless Chromium, not on device)

### Changed
- New Railway project `smart-capture` (workspace 33 Strategies LLC; no earlier
  project existed: all 18 projects were checked by source repo). Service
  `smart-capture`, URL https://smart-capture-production-e34264c6.up.railway.app.
- Deployed with `railway up` from the uncommitted working tree. The project isn't
  connected to GitHub, so pushes don't deploy.
- `.railwayignore`: new. It excludes `/training-data/` (SC3), `/models/`, `.env*`,
  and the docs, specs, scripts and knowledge-block folders. Rules are root-anchored.
  The first deploy used unanchored `models/`, which also dropped
  `public/models/` (model 404 → the app fell back to manual-only, as designed).

### Verified
On the live URL: all routes and the model files return 200. In headless Chromium with
a fake camera, `/capture` loads the real model and shows "Looking for Top View" with
no console errors.

### Watch for
- Every redeploy is a manual `railway up` (Beems-approved action) until the project is
  connected to the repo.
- The ignore rules use gitignore semantics; an unanchored folder name matches at any
  depth.

---

## 2026-12-04 — Model re-export to TFJS graph model; model-load failure → manual-only (BUILT; verified in headless Chromium, not on device)

### Changed
- `public/models/sneaker-angles/`: `model.json` and both shards re-exported from the
  same `models/sneaker_angles_model_v2.keras` weights. The route was Keras 3
  `Model.export` → SavedModel → `tensorflowjs_converter` 4.22.0 →
  `tfjs_graph_model`, fp32. `metadata.json` gained `format` and `source`;
  `labels.json` is unchanged. Approved by Beems as a model swap.
- `src/core/ml/adapters/TFJSAdapter.ts`: `tf.loadGraphModel` (GraphModel). The
  predict contract is unchanged: float32 [1,224,224,3] in [0,1] → 8 softmax probs in
  `labels.json` order. Tensors are freed in `finally`, and `isReady` is set only
  after warmup.
- No retraining. Labels, label order, input size, normalization and thresholds
  are unchanged.
- Model-load failure no longer dead-ends (SC1):
  - `CaptureSession.ts`/`types.ts`: new `ENTER_MANUAL_ONLY` action.
  - `useCaptureSession.ts`: dispatches it when `modelStatus === 'error'`.
  - `capture/page.tsx`: starts the session on `error` too. The "Something went
    wrong / Go Back" screen was removed, so the existing manual-only banner and
    "Capture Anyway" take over.

### Why
The Keras 3.13 layers export never loaded in tfjs 4.22 (`An InputLayer should be
passed either a batchInputShape or an inputShape`, found in SP-10), so the web
prototype could never run the real model. When it failed, testers had no manual path.

### Swap check (constitution §11)
Run 2026-12-04 on a MacBook (arm64) against the working tree, by
`smartcapture-tech-expert`, plus a browser check by Claude.
- It loads with the repo's `@tensorflow/tfjs` 4.22.0 in Node 22 (CPU) and in
  headless Chromium 159 (WebGL on SwiftShader, software GL).
- Keras vs TFJS on the 405 val images (same tensors): top-1 matches 405/405 on both
  backends. Max |Δp| is 6.1e-6 on CPU and 5.5e-6 on WebGL; mean |Δp| is about 1.6e-7.
- TFJS val accuracy is 72.35% (293/405), the same as Keras and
  `models/evaluation_results.json`. Per-class precision/recall are identical.
- Model files are 4,605,701 bytes (was 4,656,500).
- `npm run build` and `npm run lint` pass.
- `/capture` in headless Chromium against the production build, with a fake camera
  (Playwright):
  - Real model: detection runs ("Looking for Top View"), no console errors.
  - `model.json` blocked: the manual-only banner shows, "Capture Anyway" advances
    Top View → Sole, and the capture is saved to localStorage.

### Watch for
- Not verified on a real GPU or on a phone (iOS Safari, Android Chrome); that's V2.
  No latency, fps or load-time numbers exist (SC2).
- Never ship a Keras-3 layers-model export again. Use the graph-model route; the
  scripts are in the session scratchpad and aren't in the repo yet.
- The live preprocessing (bilinear canvas squash of the full frame) still differs from
  training (pre-resized images read with nearest-neighbour). That's R2 / ML-1, and
  it's not measured.

---

## 2026-12-04 — SP-10 side-label audit + TFJS model load failure found (MEASURED offline; DOCS ONLY)

### Changed
- No code or model changes. Soul §03 Broken gained two entries. Audit outputs
  (contact sheets, CSVs, venv) are in the session scratchpad only, never in the repo
  (SC3).
- Method: `smartcapture-tech-expert` ran `models/sneaker_angles_model_v2.keras` on a
  Mac CPU in an isolated venv. It reproduced 72.35% val accuracy and the confusion
  matrix exactly.

### Findings
- **Mirror hypothesis (R3) supported:**
  - Double-blind toe-direction calls (val, clean views only): side-left 7 toe-left /
    9 toe-right; side-right 8 toe-left / 3 toe-right (Fisher p = 0.24).
  - The model ignores direction: 92.9% of side predictions are unchanged under a
    horizontal flip (548 images).
  - Val side-vs-side accuracy is 58%, against 79% on train.
- **Label noise is bigger than the mirror problem:**
  - Only 27/90 val side images are clean single-direction side views; 21 are pair
    shots and 9 aren't side views.
  - 5 identical images are labeled in both side classes.
  - 66 near-identical pairs dataset-wide, 10 of which leak across train/val.
  - `preprocess.py` ignores EXIF orientation (243/598 side images are sideways).
- **Q3 input:** merging the two side classes at runtime gives val side recall 82% and
  precision 85% (offline listing photos, not in-context).
- **Shipped TFJS model fails to load** in tfjs 4.22 (`loadLayersModel`, Node).
  Reproduced independently. The model.json is in Keras 3 format, and on error the
  capture screen shows a dead end with no manual path.

### Why
Work item 2 from the 2026-12-04 plan (Soul §05).

### Watch for
- The toe-direction counts have moderate reliability (84% agreement between the two
  calls). Beems's contact-sheet pass is authoritative.
- Don't run the frozen-embedding probe or retrain until the data is deduped, the
  splits are fixed and preprocessing is EXIF-aware. Otherwise they measure label noise.
- The model load failure hasn't been confirmed in a real browser.

---

## 2026-12-04 — V1 build check + pre-device fixes: no confidence %, capture-timing fix (BUILT, not verified on device)

### Changed
- V1 on the code as it stands: `npm install` and `npm run build` pass. `npm run lint`
  had never been configured (it opened the setup prompt), so `.eslintrc.json` was added
  (`next/core-web-vitals`, the "Strict" default). Smoke test of `npm start`: all 4
  routes, `model.json`, `labels.json` and both weight shards return 200. The camera
  flow wasn't exercised (no camera or shoe in the loop).
- ML-3, percentages removed (SC2):
  - `ConfidenceRing.tsx`: `showPercentage` prop and `%` text removed. The SVG is
    now `aria-hidden`, so there's no percent `progressbar` value.
  - `capture/page.tsx`: the percent ARIA label became a state announcement
    ("Looking for X" / "X detected, capturing").
  - `review/page.tsx`: "Confidence N%" became "Auto-captured" / "Manual capture".
  - `success/page.tsx`: the "Avg Confidence %" tile became an "Auto" count.
  - Confidence is still stored on each capture for V3. The ring arc still fills by
    confidence; replacing it with dwell progress is the rest of ML-3 (not done).
- ML-2 timing fix only (`useCaptureSession.ts`): auto-capture now fires on the frame
  whose `UPDATE_DETECTION` reaches `locked`, and stores that classified `ImageData`
  (JPEG, quality 0.92, the same as react-webcam's `getScreenshot` defaults). Before,
  it fired on the *next* processed frame, using stale closure state and a fresh
  screenshot, even if confidence had dropped by then.
  - The capture state is tracked in a ref that's advanced through the pure reducer,
    so overlapping async inferences, and the 300 ms window before `NEXT_ANGLE`
    renders, can't act on stale state or double-capture.
  - Thresholds, frame count and the manual path's behavior are unchanged; manual
    still uses `getScreenshot`.
  - The lint warning about hook dependencies was fixed as a side effect.

### Why
Beems approved the PO + tech-expert plan (Soul §05, 2026-12-04): no % and no
mismatched frame in front of device testers, before V2.

### Watch for
- Not exercised with a camera. In V2, check that auto-captured photos show the
  angle the ring locked on, and that one hold produces exactly one capture.
- Auto-captures are now encoded at full video resolution (1280×720 ideal) from the
  canvas; the size should match what `getScreenshot` produced. It's still worth
  watching the localStorage quota on iPhone (Soul §03).

---

## 2026-12-04 — Integration readiness doc revised with research findings + Soul edits (DOCS ONLY)

### Changed
- `docs/planning/tradeblock-integration-readiness.md` (v0.1 → v0.2): revised by
  `smartcapture-tech-expert` with `docs/research/capture-technical-research-2026-12.md`
  folded in. Every **[research]** marker resolved (tagged [S]/[I]/[U]) or turned
  into a spike. Option C is now VisionCamera v5 + fast-tflite (expo-camera has
  no frame access); Option A risks are sharpened; there's a capability table and
  technical input to Q2 (Beems still decides). C2 is corrected (current side
  classes are neither medial/lateral nor facing direction) with options (a)–(c).
  Added: §1.6 native-port facts, S8, a new §3.4b (ML-1–ML-4), and a new §3.11
  (SP-1–SP-10 with pass/fail criteria). C6, S4, S7, D5, P4/P5, M1, M2, B3/B4
  and §3.10 updated; §4 Q-I IDs mapped to Soul Q8–Q14.
- `SMARTCAPTURE_SOUL_DOCUMENT.md`:
  - §02 C1: two new checkboxes (detection readiness; native spike) and a sharpened
    analytics checkbox.
  - §02 C2: a new on-device latency/fps/thermal checkbox.
  - §03 Broken: the ring shows raw softmax as a percentage (SC2).
  - §03 At Risk: side-label evidence (guide text vs `inner` labels; 21/45 confusion).
  - §04: Q3 and Q12 question text rewritten.
- Applied on Beems's approval, 2026-12-04.

### Why
The readiness doc was written before the research landed and left the
technical choices open. These edits turn them into decidable options and
measurable spikes before any in-context test.

### Watch for
- Version facts (VisionCamera 5.2.5, fast-tflite 3.0.1, nitro 0.37.2, worklets
  ≥0.8 signal) were checked on npm 2026-12-04 and will go stale. Re-verify before
  SP-1.
- The ML-2 capture-timing issue (`useCaptureSession.ts:165–169`) is from code
  reading only; it hasn't been exercised.
- Size estimates (≈2 MB fp16 `.tflite`) and SP pass thresholds are proposals,
  not measurements (SC2).

---

## 2026-12-04 — Technical research + smartcapture-tech-expert agent (DOCS ONLY)

### Changed
- `docs/research/capture-technical-research-2026-12.md`: new. Synthesis of
  three web-research passes: recognition models (§A), camera + ML in the
  Expo app (§B), guided auto-capture UX (§C). Every claim tagged sourced /
  vendor / inferred / unverified.
- `.claude/agents/smartcapture-tech-expert.md`: new technical-expert agent
  (judgment rules + protocols P1–P6; evidence lives in the research doc)
- `.claude/agents/smartcapture-project-owner.md`: delegation-table row
  for the expert
- `DOCMAP.md`: 3 rows routing to the research doc, agents table; corrected
  the ideation row (its "UX research" is only a theme interface)
- `docs/planning/tradeblock-integration-readiness.md`: note pointing its
  **[research]** items at the research doc

### Why
Beems asked for a dedicated internal expert on the image-recognition,
camera-integration and capture-UX side of Smart Capture.

### Watch for
- Research was mostly snippet-level (no full-paper reads). Verify quotes
  and numbers before reusing them.
- §B is version-sensitive. VisionCamera v5 compatibility with Expo 54 /
  RN 0.81 and worklets 0.5.1 is **unverified**; spike before committing.
- Biggest technical finding: fix the side-angle label definition (facing
  direction, not inner/outer) before any retraining or threshold tuning.

---

## 2026-12-04 — Tradeblock integration-readiness work map (DOCS ONLY)

### Changed
- `docs/planning/tradeblock-integration-readiness.md`: new planning doc. It
  covers the current Tradeblock add-to-closet photo flow (traced in code), four
  integration options for in-context testing, a work breakdown tagged by repo
  and production impact, and new open questions. It holds no sequence; order
  stays in Soul §02.
- `DOCMAP.md`: row for the new doc.
- Proposed Soul §02/§04 edits went to Beems. **Applied as written later
  the same day, on Beems's approval:** Complete-row work-map pointer,
  C1/C2 Complete roadmap, sharpened Q2/Q5, new Q8–Q14.

### Why
Beems asked for a map of the work needed before Smart Capture can be tested
inside the Tradeblock app experience.

### Watch for
- Tradeblock code was read from local refs `main-app` `origin/dev` (2026-12-03)
  and `main-backend` `origin/master` (2026-12-04), without fetching. The local
  `main-app` working tree is on a stale `dev` (2026-09-04).
- Key finding: Tradeblock's `files.type` is a free-form string, and its 9-label
  vocabulary has `inner`/`outer` = medial/lateral. Writing model labels into
  real closet photos before the side mapping is resolved (R3) would mislabel
  real data.
- Q2 (integration path) is still open. The doc presents options and doesn't
  decide.

---

## 2026-12-04 — Workspace triad, DOCMAP, project-owner + doc-keeper agents (DOCS ONLY)

### Changed
- `PROJECT_CONTEXT_SMARTCAPTURE.md`: new constitution (v0.1 draft), derived
  from `../tradeblock-app/PROJECT_CONTEXT_TRADEBLOCK.md`
- `SMARTCAPTURE_SOUL_DOCUMENT.md`: new living-state doc; §02 is the only roadmap
- `SMARTCAPTURE_CHANGES.md`: this file
- `DOCMAP.md`: new routing index
- `CLAUDE.md`: new; triad, step-zero rule, unbreakable rules, known gotchas
- `.claude/agents/smartcapture-project-owner.md`, `.claude/agents/smartcapture-doc-keeper.md`: new
- Step-zero paragraph wired into all 21 agents and 18 work-doing commands;
  same-change gate added to `git/commit`, `docs/sync`, `spec/execute`
- Removed 10 agents that don't fit this project (Beems approved):
  nestjs, ai-sdk, mscw-layout-design, dashboard-ui-design (`ui-design-expert`),
  data-analyst-magazine-market, database-expert, database-postgres-expert,
  squad-agent-database-master, infrastructure-docker, infrastructure-github-actions.
  Tradeblock DB work routes to `../tradeblock-app/` agents.
- Added `description:` frontmatter to `methodical-debug`, `research-driven-debug`,
  `design/overhaul` (they had none, so step zero had become their description)

### Why
Beems asked for the same workspace design as tradeblock-gpt and plya-app,
so that build work stays anchored to goals and the docs stay findable.
Direction given: derive from Tradeblock; purpose = Tradeblock listing flow;
focus = real-device validation.

### Watch for
- The constitution's SC1–SC4, moments and tiers are Claude-drafted and
  unreviewed (Soul Q1). Don't treat them as settled until Beems confirms.
- README still has false claims (Soul §03). Not fixed in this change.

---

## 2025-12-22 — Inference error counter resets between angles (BUILT, not verified on device)

### Changed
- `src/core/capture/`: `consecutiveInferenceErrors` reset on NEXT_ANGLE,
  RETAKE_ANGLE, SKIP_ANGLE, GO_BACK (`b6d74df7`)

### Why
Errors accumulated across angles tripped manual-only mode prematurely.

### Watch for
- Manual-only mode is intentionally permanent for the session.

---

## 2025-12-22 — Phase 3: polish and deploy config (BUILT, not verified on device)

### Changed
- Placeholder mode disabled; real model used (`4ce9a922`)
- Input normalization fixed to `[0,1]` (was `[-1,1]`)
- Hardcoded thresholds replaced by the profile's 0.55
- Manual-only fallback after 5 consecutive inference errors
- ARIA labels; README; `railway.toml`; `next.config.mjs`

### Watch for
- README written in this commit contains unverified benchmarks and
  references to files that don't exist.

---

## 2025-12-22 — Phase 2: trained MobileNetV3-Small angle classifier (VERIFIED offline only)

### Changed
- `scripts/training/`: preprocess, split (85/15), train/train_v2,
  evaluate, export_tfjs (`ccd1b520`)
- `public/models/sneaker-angles/`: TFJS export (~4.4 MB)
- `models/evaluation_results.json`: 72.35% val accuracy (405 images)

### Watch for
- Side-left/side-right are weak (F1 0.54 / 0.41). See Soul §03 and R3.

---

## 2025-12-22 — Phase 1: full prototype flow with placeholder model (BUILT)

### Changed
- Next.js 14 app, `src/core/` engine, sneaker profile, all screens
  (`18a10108`, refactor `0f587fa5`)

*Entries before 2026-12-04 were backfilled from git history.*
