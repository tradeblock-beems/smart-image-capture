# Capture guidance refresh: Tradeblock photo names and set, pair silhouettes

- **Status:** Implemented 2026-12-07 (validated; minor changes applied; Beems's decisions: re-arm yes, side naming as proposed); deployed 2026-12-07
- **Authors:** Claude (with Beems), 2026-12-07
- **Related:** `specs/feat-recognition-tuning-round1.md` (detection per angle), `specs/feat-landscape-capture.md`

## Overview

Make the capture flow use the Tradeblock app's photo names and photo set, keeping the current order. Replace the on-screen silhouettes with outlines that match what the camera actually shows when the photo is framed: both shoes, the way people really shoot them.

## Problem Statement

From Beems's device test (2026-12-07) and the Tradeblock "Recommended photos" screen he shared:
- **"Left side / Right side" is perspective-dependent.** Tradeblock says *Outer sides* / *Inner sides*, which is universal.
- **The silhouettes don't match the viewfinder.**
  - Toe box shows one shoe; the photo shows two.
  - Top-down and bottoms point toes down; real photos are toe-up.
  - Several outlines are unclear about what to frame.
  - All 14 captured photos show the **pair**.
- **Box is unreachable.** The flow ends as soon as the required angles are captured (`NEXT_ANGLE` sets `isComplete`), and there's no Skip button, so the optional Box step never shows. It was "Missing" in both runs. Tradeblock has two box photos (front and back).

## Goals

- **Names:**
  - Top down, Bottoms, Back, Front, Outer sides, Inner sides, Size label, Shoe box front, Shoe box back.
  - **Order kept:** top, bottoms, back, front, outer, inner, size label, box front, box back.
- **Set:** 9 photos, matching Tradeblock. The two box photos are optional.
- Optional photos are reachable and skippable.
- **New silhouettes**, all drawn as the pair:
  - top down and bottoms toe-up;
  - back and front as two heels / two toes side by side (Tradeblock's icons are the reference);
  - both side photos as two shoes, vertical, toes up, soles touching in the middle (matches 3 of Beems's 4 side photos);
  - a label for size label;
  - a box for the box photos.
- Instruction text that matches the new guidance.

## Non-Goals

- Changing the order to Tradeblock's.
- Model or recognition changes (recognition spec). Both box photos use the existing `box` class.
- Animated or step-by-step tutorials.
- Changing the capture frame size or shape.
- Matching Tradeblock's tile design.

## Technical Approach

- `src/profiles/sneakers/sneaker.profile.ts`:
  - angle ids, display names, instructions, `guideSvg`, `requiredAngles`, `optionalAngles`, `ui.overlays`.
  - **Model labels** (`SNEAKER_ANGLE_LABELS`, `labels.json`) are unchanged.
- **Angle ids:**
  - keep `top-down`, `sole`, `heel`, `toe`, `size-tag`;
  - rename `side-left` → `outer-sides` and `side-right` → `inner-sides`, removing the perspective words from code too;
  - replace `box` with `box-front` and `box-back`.
  - Ids appear in storage and export filenames only; no persisted data needs migrating, because a fresh run clears storage (2026-12-07).
- **Side assignment:** position 5 (old side-left) becomes Outer sides, matching Beems's own mapping ("left side, i.e. the outer side") and Tradeblock's order.
- **Recognition is unaffected.** Both side steps accept either side class (recognition spec), so which model class means which side doesn't matter here.
- `src/core/capture/CaptureSession.ts`:
  - `NEXT_ANGLE` completes only after the last angle.
  - Required angles can still not be skipped (`SKIP_ANGLE` already guards this).
- `src/app/capture/page.tsx`: **Skip** button on optional angles, next to the manual capture area.
  - Disabled unless the session is active and not mid-capture.
  - Without that guard, a tap in the 300 ms after a capture runs `SKIP_ANGLE` and then the pending `NEXT_ANGLE`, skipping two steps.
  - `skipAngle` in `useCaptureSession` switches to `dispatchTracked` and returns early while `isCapturingRef` is set.
- `areRequiredAnglesCaptured` drops out of `NEXT_ANGLE` but stays exported; it's still a valid helper.
- `public/profiles/sneakers/silhouettes/`:
  - new SVGs `top-down`, `sole`, `heel`, `toe`, `outer-sides`, `inner-sides`, `size-tag`, `box-front`, `box-back`;
  - delete `side-left.svg`, `side-right.svg`, `box.svg`.
- `src/core/ui/overlays/GuideOverlay.tsx`: silhouette inset 12% → 6%, so the pair outline matches how much of the frame the shoes fill in real photos (about 80–90% in Beems's crops).
- `src/app/page.tsx`: landing copy "7 essential angles" → "7 essential photos + 2 optional box shots".

## Implementation Details

### Angles (order unchanged)

| # | id | Display name | Model classes | Required | Instruction |
|---|---|---|---|---|---|
| 1 | `top-down` | Top down | [0] | yes | Both shoes side by side, toes pointing up. Camera straight down. |
| 2 | `sole` | Sole (Bottoms) | [1] | yes | Flip both shoes over, toes pointing down. Camera straight down. |
| 3 | `heel` | Heel (Back) | [2] | yes | Both heels side by side. Camera level with the heels. |
| 4 | `toe` | Toe box (Front) | [3] (+ rotations) | yes | Both toes side by side. Camera level with the toes. |
| 5 | `outer-sides` | Outer sides | [4, 5] | yes | Lay both shoes on their sides, soles touching, outer sides up, toes up. Camera straight down. |
| 6 | `inner-sides` | Inner sides | [4, 5] | yes | Lay both shoes on their sides, soles touching, inner sides up, toes up. Camera straight down. |
| 7 | `size-tag` | Size label | [6] (bar 0.8) | yes | Point the camera at the size label inside the shoe. |
| 8 | `box-front` | Shoe box front | [7] | optional | The end of the box with the label. |
| 9 | `box-back` | Shoe box back | [7] | optional | The opposite end of the box. |

- **Hard prerequisite: the recognition spec.**
  - The fetch script maps Tradeblock `inner` → side-left (class 4), so a single-class outer-sides step would point at inner photos.
  - With `classIndices: [4, 5]` on both side steps, the mapping no longer matters.
  - Ship the recognition spec first, or in the same change.
- **`SneakerAngle`** (`src/profiles/sneakers/index.ts`) is derived from the model labels, so it keeps the old names on purpose. Don't "fix" `labels.json`: model output order depends on it.

### Silhouette style

- `viewBox="0 0 200 200"`, matching the square capture frame.
- White stroke 2–2.5px, fill `rgba(255,255,255,0.12)`, rounded joins.
- No gradients or text.
- The pair is centered and fills about 85% of the box.

Shapes are traced from Beems's photos:

| Angle | Shapes |
|---|---|
| Top down | Two shoe outlines from above, toes at top, collar openings near the bottom, small gap between the shoes |
| Bottoms | Two outsoles, toes at top, heels at bottom, mirror pair |
| Back | Two heel counters side by side: rounded top, flat sole line |
| Front | Two toe boxes side by side: rounded toe caps, flat sole line, lace area hinted |
| Outer sides / Inner sides | Two side profiles, toes up. Soles meet on the vertical center line, uppers extend outward, collars at the outer bottom corners |
| Size label | Rounded rectangle label, slightly rotated, with 3–4 short line marks |
| Box front / back | Box end: rectangle with a lid line near the top (back is the same shape) |

### Re-arm between same-class steps (decided: Beems, 2026-12-07)

**Problem.** Box front → Box back share class 7, and Outer → Inner sides share [4, 5]. When the next step starts, the camera is still on the same subject, so the second step can auto-capture a copy of the first, or the subject mid-turn.

**Proposed rule.** When a step's model classes overlap the previous step's:
- auto-capture is held off until the angle score has been **below** threshold for `minFramesForCapture` frames (the user moved, flipped or turned the subject);
- the "Capture Anyway" timer and the Skip button work as usual (SC1);
- implemented as a `rearmRequired` flag set by `NEXT_ANGLE`/`SKIP_ANGLE` and cleared in `UPDATE_DETECTION`.

**Risk.** If the score never dips (for example, a box stays recognized the whole time it's turned), that step falls back to manual after 5 s.

**Decision:** re-arm (Beems: "rearm is fine"). The alternatives (a longer hold, manual-only box back, accepting the risk) were not chosen.

**State:**
- `CaptureSessionState` gets `awaitingRearm: boolean` and `rearmFramesBelow: number`.
- `NEXT_ANGLE`/`SKIP_ANGLE` set `awaitingRearm` when the new angle's `classIndices` overlap the previous angle's.
- While awaiting re-arm, `UPDATE_DETECTION` counts frames below the bar instead of frames at it. At `minFramesForCapture` it clears the flag; until then, frames at the bar reset the count and never start a hold.
- `START_SESSION`, `GO_BACK` and `RETAKE_ANGLE` clear it.

### Flow completion

- `NEXT_ANGLE` sets `isComplete` only when `nextIndex >= angles.length`.
- **Skip** on an optional angle dispatches `SKIP_ANGLE`, which already completes after the last angle.
- **The review screen needs no change:** it loops over `profile.angles` and shows "Optional" for missing optional angles.
- **Retake:** it's already a full re-run; the capture page never dispatches `RETAKE_ANGLE`. If true single-angle retake is wired up later, the new `NEXT_ANGLE` would walk through every later angle, so that work must jump back to review instead.

## User Experience

- After the size label, the user sees Shoe box front with a Skip button, then Shoe box back.
- No box at hand: two taps on Skip finish the flow.
- Manual capture ("Capture Anyway") still appears after 5 s on every angle (SC1).

## Testing Approach

1. **Build:** `tsc`, lint and build pass.
   - Reducer checks (scratchpad `holdtest`):
     - `NEXT_ANGLE` completes only past the last angle;
     - re-arm is set only when classes overlap;
     - while re-arming, frames at the bar don't lock; 3 below clear it; a lock is possible afterwards;
     - Skip on a required angle does nothing.
2. **Playwright, blocked model (manual-only):**
   - setup: Chromium fake-camera flags, plus a route abort on `**/model.json` so the model fails and the session drops to manual-only;
   - all 9 steps appear in order with the new names;
   - Skip shows only on box steps;
   - skipping both box steps reaches review with 7 photos and "Optional" on both box tiles;
   - capturing all 9 reaches review with 9.
3. **Visual:** screenshot each step's silhouette at 390×844 (scratchpad), compared against Beems's photos; Beems signs off on device.
4. **Export:** the test-run zip uses the new ids (`05-outer-sides.jpg`, `08-box-front.jpg`).

## Amendment (Beems, 2026-12-07, after device test round 2)

- Sneaker-native names with the simpler Tradeblock label in parentheses: Sole (Bottoms), Heel (Back), Toe box (Front).
- The Bottoms silhouette and instruction point toes **down**; every other silhouette stays toe-up.

## Documentation

- `SMARTCAPTURE_CHANGES.md` entry.
- CLAUDE.md inner/outer gotcha: name the new ids, and note that both side steps accept either side class.

## Open Questions

1. Silhouette shapes get Beems's sign-off on device.

## Future Improvements and Enhancements

**Out of scope for this implementation.**
- Adopt Tradeblock's order (Outer, Inner, Top down, …).
- Per-model silhouettes (high-top vs low-top) or silhouettes generated from the pair's catalog image.
- An animated "how to lay the shoes" hint for the side photos.
- Distinct box-back artwork once we know what Tradeblock users typically shoot there.
- Fix the fetch script's inner/outer → side-left/side-right mapping when retraining (CLAUDE.md gotcha).
- Add the missing `public/manifest.json` (referenced in `layout.tsx`).

## References

- Device runs: `test-captures/20261207-114959`, `test-captures/20261207-115359`
- Tradeblock "Recommended photos" screenshot (Beems, 2026-12-07)
- `src/core/capture/CaptureSession.ts` (`NEXT_ANGLE`, `SKIP_ANGLE`)
