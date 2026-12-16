# Touch-up: one-step lighting and color fix after capture

- **Status:** Implemented 2026-12-07 (validated; re-validation minor changes applied); deployed 2026-12-07. Built with `overrides: Record<angleId, boolean>` rather than `off`, so a wand can also turn a photo *on* when the run's choice is off
- **Authors:** Claude (with Beems), 2026-12-07
- **Research:** `docs/research/auto-enhance-photo-lighting.md` (recommendation, step 1)

## Overview

After the last photo, before the review grid, a short "touch up your photos?" step:
- it shows the photos as captured, then animates the touch-up onto all of them, so the user sees before and after;
- touch-up is on by default, and the user keeps it or chooses originals in one tap;
- on review, a magic-wand badge on each photo shows whether it's touched up and toggles just that photo.

Lighting and color only, computed on the phone.

## Problem Statement

- The most common quality problem in Tradeblock user photos is poor or very yellow indoor lighting (Beems).
- A fix needs to:
  - be cheap;
  - never invent detail;
  - never misrepresent condition or colorway, since these are trade listings;
  - not slow capture down.
- Beems's flow: capture everything first, then decide once for all photos. He expects most people to want it on for everything or off for everything.

## Goals

- **New step** between capture completion and review:
  - shows the photo grid unfiltered;
  - about 1 s later, crossfades to touched-up versions;
  - "Use touch-ups" (primary, default) or "Keep originals".
- **Review:**
  - a wand badge in each tile's top-right shows touch-up on or off and toggles that photo;
  - the full-screen preview shows the current version and has the same toggle.
- **The original is always kept;** touch-up is reversible per photo at any time on review.
- The test-run export carries the final photos, the originals of touched-up photos, and the touch-up settings, so device tests can compare them.

## Non-Goals

- Marking enhanced photos in listings, or showing originals to other users (Beems: not proactively; open question on the roadmap).
- Learned models, cloud enhancement, sharpening, CLAHE, retouching.
- A strength slider or per-adjustment controls.
- Applying touch-up to the model's input during capture.
- Sampling the Tradeblock database for validation. It reads production data, so it's an interrupt action (see Future).

## Technical Approach

### Algorithm

New module `src/core/enhance/autoEnhance.ts`; pure functions, no dependencies. It's a TypeScript port of the prototype run on Beems's 23 photos (`scratchpad/enhance_proto.py`, final version); gains match within 0.002 on three of his photos.

```ts
export interface TouchUpParams { gains: [number, number, number]; lo: number; hi: number; gamma: number }
export function computeTouchUp(img: ImageData): TouchUpParams
export function applyTouchUp(img: ImageData, p: TouchUpParams): ImageData
```

1. **White balance from low-saturation pixels only:**
   - pixels with luminance 0.08–0.95 and saturation `(max−min)/max < 0.35`, in sRGB values with no linearization;
   - if they're under 5% of the frame, gains are `[1,1,1]`;
   - otherwise Shades-of-Gray with p = 6 per channel, `gain = mean(illum)/illum_c`, clamped to [0.80, 1.25], then blended at 0.7 strength.
   - **Why this cutoff:**
     - an all-pixel estimate turned a gum outsole blue-gray (R ×0.89, B ×1.16), and so did a two-pass variant;
     - a cutoff of 0.25 missed whites under a yellow cast entirely;
     - 0.35 keeps the gum sole (R ×0.96, B ×1.05), corrects a moderate yellow cast (R/B 1.40 → 1.10) and the warm box shot, and leaves very strong casts alone (fails safe).
2. **Auto-levels on luminance:**
   - 0.5th / 99.5th percentile black and white points;
   - the stretch is capped: `lo ≤ 0.10`, `hi ≥ 0.80`;
   - the same scale is applied to all channels.
3. **Brighten-only gamma:** toward a mean luminance of 0.45, `gamma ∈ [0.8, 1.0]`, so photos are never darkened. The first prototype darkened bright daylight photos.

- Params are computed from a ≤300 px downsample of the original (speed); `applyTouchUp` runs on the full photo through three 256-entry lookup tables; JPEG 0.92.
- `isNoticeableTouchUp`: any gain off 1 by more than 0.02, `lo > 0.02`, `hi < 0.98`, or gamma off 1 by more than 0.02.
- Gamma falls back to 1 if not finite.

### Storage (localStorage stays small)

- Touched-up images are **not** stored. Nine extra data URLs would roughly double storage and risk iOS's localStorage limit.
- New key `smart-capture-touchup`: `{ choice: 'on' | 'off' | null, off: Record<angleId, true> }`.
  - `off` holds per-photo opt-outs.
  - No params are stored.
  - Cleared with the captures (`clearCaptures`).
  - `addCapture` clears `off[angleId]` for a replaced photo.
- **`getFinalImage(capture)`:**
  - computes params and the render lazily;
  - caches them in memory, keyed by `angleId` plus a fingerprint of the image: data-URL length plus a short hash of samples across the data URL, so a rotated photo, with the same timestamp and possibly the same length, still misses the cache;
  - a retaken or rotated photo therefore recomputes;
  - a full reload just recomputes.

### Flow

- **Capture completion:**
  - goes to `/touch-up` only when `choice === null`, otherwise `/review`;
  - a retake keeps the earlier choice silently, and new photos follow it.
- **`/touch-up` page:**
  - loads captures and computes params plus renders (async, with a spinner if it isn't ready);
  - shows a 3×3 grid of originals, "Touching up your photos…";
  - after 1 s, crossfades over 0.8 s to the touched-up versions; then the title "Touch up lighting & color?" and a one-line note: "Adjusts lighting and color only. You can turn it off per photo.";
  - buttons "Use touch-ups" (primary) and "Keep originals"; either one saves the choice and goes to `/review`.
  - **Skip it entirely** if no photo changes noticeably: store choice `off` and go straight to review.
  - If renders aren't ready within 6 s or throw (e.g. iOS canvas memory), store `off` and continue with originals (SC1).
  - Navigation uses `router.replace`, so Back doesn't replay the step.
- **Review:**
  - tiles show the final version: touched up if `choice === 'on'` and not in `off`;
  - the wand button sits top-right, replacing the green check (every filled tile is captured anyway);
  - **tile markup changes:** a wrapper `div` with the preview button and the wand button as siblings (no nested buttons);
  - tapping the wand toggles that photo without opening the preview;
  - the preview has the same toggle;
  - with choice `off`, the wands show off and turning one on adds it.
- **Success page / downloads:** use the final versions.
- **Share and user activation (iOS):**
  - review pre-renders every final photo, and every original that's needed, in an effect, the same way `measureCaptures` works;
  - `buildTestRunZip` stays synchronous over that cache;
  - "Share test run" is disabled while any render is pending, including just after a wand toggle or Rotate;
  - so there are no awaits before `navigator.share()`.
- **Export (`testRun.ts`):**
  - `NN-angle.jpg` is the final version;
  - touched-up photos also include `NN-angle.original.jpg`;
  - `run.json`/`run.md` record the choice and per-photo on/off plus params.
- **Retake:** a full re-run keeps the choice and skips the touch-up step; new photos are rendered lazily on review.

### Files

- New:
  - `src/core/enhance/autoEnhance.ts` (plus `index.ts`);
  - `src/lib/touchUp.ts` (storage plus a `getFinalImage(capture)` render helper with an in-memory cache);
  - `src/app/touch-up/page.tsx`.
- Changed:
  - `src/app/capture/page.tsx` (completion route);
  - `src/app/review/page.tsx` (wand, final versions, export);
  - `src/app/success/page.tsx` (final versions);
  - `src/lib/storage.ts` (`clearCaptures` clears the touch-up key);
  - `src/lib/testRun.ts`.

## Testing Approach

1. **Pure functions** (scratchpad node script, synthetic `ImageData`):
   - a warm-cast gray image gets gains that bring R≈G≈B within 5%;
   - an image that's all one saturated color gets gains `[1,1,1]`;
   - a bright image gets gamma 1.0;
   - a dark image gets gamma < 1;
   - `applyTouchUp` with identity params returns the same pixels.
2. **Parity:** port output on Beems's run-1 gum sole and a warm box shot matches the Python prototype's gains within 0.01. `lo`, `hi` and gamma come from histogram bins, so they're close but not exact.
3. **Browser (Playwright, blocked model):**
   - after the last capture → `/touch-up`; originals show first, then touched-up;
   - "Use touch-ups" → review with all wands on; toggling one → off; export has `.original.jpg` only for the on ones;
   - "Keep originals" → all wands off.
4. **Build:** `tsc`, lint and build pass.
5. **Device (Beems):** does the animation read clearly, and do touched-up photos look better and still honest?

## Decisions

- **Default on, applied to all photos at once,** with no "enhanced" badge in listings. This is Beems's direction (2026-12-07), and it overrides the research doc's conservative defaults ("never default-on", "label as Enhanced").
  - It's logged in the Soul decision log, with a note in the research doc.
  - Badge question: Soul Q15.
- **Accepted risk:** parameters haven't been tested on yellow-lit listing photos, and default-on means a colorway shift could go unnoticed. The capped gains, the neutral-only estimate and the fail-safe on strong casts are the guards.

## Open Questions

None blocking. Parameters are first guesses validated on 23 daylight-heavy photos; they need tuning on yellow-lit photos (Future).

## Future Improvements and Enhancements

**Out of scope for this implementation.**
- **Tune on Tradeblock photos:**
  - review a sample of listing photos from the database with the database owner, and pick yellow-lit ones;
  - this reads production data: interrupt action, ask Beems first.
- A learned color-constancy model, only if the classic method falls short (research doc, step 2).
- Listing badge / "view original" (roadmap open question).
- Port to the Expo app as a Skia color matrix (research doc §4).

## References

- `docs/research/auto-enhance-photo-lighting.md`
- Prototype results: `test-captures/enhance-preview/before-after-*.jpg` (gitignored)
