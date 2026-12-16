# Recognition tuning after device test round 1 (sides, toe box, size label)

- **Status:** Implemented 2026-12-07 (validated; minor changes applied); deployed 2026-12-07
- **Authors:** Claude (with Beems), 2026-12-07
- **Related:** `specs/feat-capture-guidance-refresh.md` (names, silhouettes), `specs/feat-landscape-capture.md`

## Overview

Three per-angle changes to how the capture flow decides "the camera sees the target angle". The model is not retrained:
- both side steps accept any side view;
- the toe-box step also classifies rotated copies of the frame;
- the size-label step uses a stricter score bar.

## Problem Statement

Evidence comes from Beems's device runs `test-captures/20261207-114959` and `test-captures/20261207-115359` (iPhone, iOS 18.7 Safari, 2026-12-07). Offline checks used the same model (`models/sneaker_angles_model_v2.keras`) on those photos and on the val split. Offline scores track the app's own logged scores closely (run-1 side photo: 0.60 offline, 0.58 in the app).

1. **Sides.**
   - Inner and outer sides are shot the same way: both shoes, soles touching, top-down, identical silhouettes.
   - The model sees "a side view" confidently on all four side photos: side-left + side-right = 0.77–0.99 across 0°/90°/270°.
   - It can't say which side. It picks side-left for both the inner and the outer photos (e.g. 0.73 left / 0.25 right on a right-side photo).
   - The right-side step never auto-captured: 2/2 manual.
   - SP-10 found the side labels noisy; only 27 of 90 val images are clean side views.
2. **Toe box.**
   - The run-1 upright toe photo scores **heel 0.90, toe 0.08**. The same photo rotated 90° scores toe 0.75.
   - Beems could only auto-capture toe box by turning the phone to landscape.
   - Root cause: `preprocess.py` ignores EXIF orientation, so 38–58% of each class was trained sideways (toe: 159/299).
3. **Size label.** The countdown starts as soon as the phone is inside the shoe, even when it isn't pointed at the label (Beems's note, run 1).

## Goals

- Outer-sides and inner-sides steps auto-capture on any clear side view of the pair, whichever side it is.
- Toe box auto-captures when the phone is held in portrait.
- The size-label step requires a stronger match before the countdown starts.
- Detection settings stay in the profile (CLAUDE.md gotcha), configured per angle.

## Non-Goals

- Retraining, relabeling or any change to `public/models/` (a model swap is an interrupt action).
- Telling inner from outer sides, or detecting a duplicate side shot.
- Text/OCR detection on the size label.
- Rotated-copy classification for angles other than toe box (see Future Improvements).
- Renames and silhouettes (guidance spec), and landscape layout (landscape spec).

## Technical Approach

Extend the per-angle detection config. Have the model adapter classify a batch of frame orientations in **one** model call; the graph model's input is `[-1, 224, 224, 3]`, so batching is supported. Compute an **angle score** with a pure function in `src/core/capture/`.

Files:
- `src/profiles/types.ts`
  - `AngleDetectionConfig`:
    - `classIndex` → `classIndices: number[]`;
    - add optional `testRotations` and `confidenceThreshold`. There is no per-angle hold override: no angle needs one.
- `src/profiles/sneakers/sneaker.profile.ts`: new detection values.
- `src/core/ml/types.ts`, `src/core/ml/adapters/TFJSAdapter.ts`, `src/core/ml/useInference.ts`
  - `predict(imageData, rotations?)` returns one probability vector per orientation.
- `src/core/capture/CaptureSession.ts`
  - `getAngleScore()`, `getAngleThreshold()`;
  - the reducer uses the current angle's threshold.
- `src/core/capture/useCaptureSession.ts`: use the angle score, not the single-class lookup.
- `src/app/capture/page.tsx`: skip a frame if the previous inference is still running.
- `src/lib/testRun.ts`: relabel the score line as the "angle score".

## Implementation Details

### Config

```ts
export interface AngleDetectionConfig {
  type: 'classification';
  /** Model classes that count as this angle; their probabilities are summed */
  classIndices: number[];
  /** Extra clockwise rotations of the frame to classify; score = max over upright + these */
  testRotations?: Array<90 | 270>;
  /** Overrides profile.detection.confidenceThreshold for this angle */
  confidenceThreshold?: number;
}
```

Sneaker profile:
- **Both side steps:** `classIndices: [4, 5]`.
- **Toe box:** `classIndices: [3], testRotations: [90, 270]`.
- **Size label:** `classIndices: [6], confidenceThreshold: 0.8`.
- **Everything else:** single class, unchanged.

### Inference

- `TFJSAdapter.predict(imageData, rotations = [])`:
  - builds the `[1,224,224,3]` input;
  - for each rotation, derives a rotated copy:
    - 90° CW = `reverse(transpose(x,[0,2,1,3]), 2)`;
    - 270° CW = `reverse(transpose(x,[0,2,1,3]), 1)`;
  - concats into `[k,224,224,3]` inside `tf.tidy` and runs once;
  - splits the flat `[k*8]` result of `data()` into k vectors, returned as `number[][]` in `[0, ...rotations]` order;
  - disposes every tensor (keep the existing `finally` pattern);
  - `load()` also warms up a batch of 3, because WebGL compiles per input shape and the first toe-step frame would otherwise stall.
- `PlaceholderAdapter` returns one random vector per orientation.
- `useInference.predict(imageData, rotations?)`:
  - `InferenceResult` keeps `predictions` and `topPrediction` (upright);
  - adds `probabilitiesByRotation: number[][]`.

### Angle score

```ts
/** Max over orientations of the summed class probabilities; 0 for no input */
export function getAngleScore(byRotation: number[][], detection: AngleDetectionConfig): number {
  return byRotation.reduce(
    (best, p) => Math.max(best, detection.classIndices.reduce((s, i) => s + (p[i] ?? 0), 0)),
    0
  );
}
export const getAngleThreshold = (angle, profile) => angle.detection.confidenceThreshold ?? profile.detection.confidenceThreshold;
```

- The reducer's `UPDATE_DETECTION` uses `getAngleThreshold(getCurrentAngle(state, profile), profile)`.
- `useCaptureSession.processFrame`:
  - records the target angle **before** `predict`;
  - calls `predict(imageData, targetAngle.detection.testRotations)`;
  - after the await, drops the result if `stateRef.current`'s angle has changed (skip/back/retake use plain `dispatch`);
  - dispatches `UPDATE_DETECTION` with `getAngleScore(...)`;
  - `frameAtThreshold` uses the same threshold;
  - the stored `CapturedImage.confidence` becomes that angle score.
- **Busy guard:**
  - the page's 15 fps loop calls `processFrame` without awaiting it, so calls can overlap;
  - add an `inFlightRef` in `processFrame` that skips a frame while the previous one is still being classified;
  - matters more on the toe step's batch of 3.
- **`testRun.ts`:**
  - keep the JSON key `targetScoreAtCapture`, so existing runs still read;
  - reword the `run.md` line to "angle score (raw, uncalibrated; sides = sum of both side classes; front = best of upright/rotated)".

### Saved photo

Unchanged: the saved photo is always the upright frame, never a rotated copy.

## Testing Approach

No test runner exists in the repo; follow the existing pattern of scratchpad scripts.
1. **Pure-function checks** (node script, like `holdtest/test.js`):
   - `getAngleScore`: sum across classes, max across rotations, missing index treated as 0;
   - threshold and hold override vs fallback;
   - reducer locks at the per-angle threshold;
   - the existing 9 hold checks still pass.
2. **Adapter check** (Playwright, real model):
   - `predict(frame, [90, 270])` returns 3 vectors of 8 that each sum to ≈ 1;
   - the upright vector equals the single-orientation result;
   - no tensor leak: `tf.memory().numTensors` is stable over 50 calls.
3. **Offline expectation:**
   - the run-1 upright toe photo now clears 0.55 via a rotated copy;
   - both side photos from each run clear 0.55 on summed sides.
4. **Build:** `tsc`, lint and build pass; browser checks pass (real model and blocked-model manual-only).
5. **Device (Beems):**
   - toe box auto-captures in portrait;
   - both side steps auto-capture;
   - the size-label countdown no longer starts on the shoe interior alone.

## Measured baselines

Offline, Keras, val split. Images are EXIF-corrected to upright and center-cropped square. Threshold 0.55, 2026-12-07. Val shares duplicates with train (SP-10), so treat these as optimistic and relative only.

| Change | Recall (target images) | False-trigger rate (other classes) |
|---|---|---|
| Toe, upright only → upright+90+270 | 56% → 64% | 1.9% → 2.2% |
| Sides, best single class → summed | side-left 49%, side-right 16% → 77% | 5.0% / 2.8% → 3.2% |
| Size label, 0.55 → 0.80 | 76% → 60% | 2.5% → 1.1% |

- The size-label false triggers in val come from box (5) and side (4) images.
- The val set has no "shoe interior without label" images, so the problem Beems reported can't be measured offline. Only the device test can confirm it.
- These numbers are per single frame. Live capture also needs 3 consecutive frames plus a 3 s hold.

## Performance

The toe step runs a batch of 3 instead of 1, so inference cost on that step is roughly 3×; other steps are unchanged. Device latency is unmeasured. Watch frame rate on that step in the next device test, and report any slowdown in the run notes.

## Ordering

- Lands **before** `feat-capture-guidance-refresh.md`, using today's angle ids.
- Box keeps `classIndices: [7]`. The guidance spec later renames ids and gives both box steps `[7]`.

## Accepted trade-offs

- Same side captured twice: no warning. Beems: "if yes then assume a match".
- **Size-label bar 0.8:**
  - only the device test can judge it;
  - revert to 0.55 if a clearly framed label needs more than a few seconds to start the countdown;
  - raise it further if interiors without a label still trigger.

## Open Questions

None blocking.

## Future Improvements and Enhancements

**Out of scope for this implementation.**
- Retrain with EXIF-corrected images plus rotation augmentation. This is the real fix for orientation bias, and the precondition for orientation-robust recognition on every angle (Beems's "ideal world").
- Rotated-copy classification on all angles. Offline it raises recall (top-down 53→73%) but also false triggers (sole 2.2→8.1%), at roughly 3× compute on every step.
- Merge side-left/side-right into one "side" class in a retrain. Fix the inner/outer → left/right mapping in the fetch script.
- Label-text check (OCR) for the size label, if the stricter bar isn't enough.
- Duplicate-side detection (same side shot twice).
- Run inference in a worker / measure device latency (ML-1).

## References

- Device runs: `test-captures/20261207-114959/run.md`, `test-captures/20261207-115359/run.md`
- SP-10 audit: `SMARTCAPTURE_CHANGES.md` (side-label noise, EXIF ignored)
- Offline scripts (scratchpad, not committed): `predict_runs.py`, `tta_eval.py`
- Constitution SC1 (guide, never gate), SC2 (measured numbers only)
