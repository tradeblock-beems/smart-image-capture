# Landscape capture: the capture screen follows the phone into landscape

- **Status:** Implemented 2026-12-07 (validated; minor changes applied); deployed 2026-12-07
- **Authors:** Claude (with Beems), 2026-12-07
- **Related:** `specs/feat-recognition-tuning-round1.md` (toe box works in portrait), `specs/feat-capture-guidance-refresh.md` (silhouettes)

## Overview

Portrait stays the default, and every photo can be taken in portrait. If the user turns the phone to landscape, the capture screen re-lays itself out so the frame, silhouette and controls are right-way-up and usable, and the saved photo is upright.

## Problem Statement

- In test run 2, Beems turned the phone sideways to get toe box to auto-capture.
- The capture screen's layout is portrait-only:
  - a header, a square frame sized `min(88vw, 56vh)`, and a tall footer stacked vertically;
  - in landscape (e.g. 874×402) the frame shrinks to about 225 px and the footer crowds the screen.
- Beems: "If a user decides they do want to rotate their phone and capture everything in landscape mode, ideally the actual UI would shift to landscape mode … so that the guidance on screen also adjusts accordingly."
- The recognition spec removes the *need* to rotate for toe box. This spec makes rotating a supported choice.

## Goals

- When the page is in landscape, the capture screen uses a landscape layout:
  - large square frame on one side;
  - progress, angle name, instructions, status, the manual-only banner and buttons in a side column.
- Silhouettes stay toe-up relative to the screen: the same SVGs, which match what the camera shows in that orientation.
- Saved photos are upright as the user saw them.
- **Rotating mid-countdown** cancels the hold.
  - What really stops a mid-rotation photo is the 3 s hold. `matchMedia` fires only once the OS commits to the rotation, so a few frames taken while tilting are classified before the cancel arrives.

## Non-Goals

- Detecting phone rotation when the OS rotation lock is on (see Open Questions).
- Landscape layouts for landing, review and success. They scroll and already work; just verify they don't break.
- Forcing or locking orientation.
- Different capture-frame aspect ratios (the frame stays square).

## Technical Approach

- **How the browser behaves:** when the device's rotation lock is off, iOS Safari and Android Chrome rotate the page.
  - The camera track then delivers landscape frames.
  - `getCoverSourceRect` already maps the on-screen frame to video pixels from live `videoWidth/videoHeight` and the frame's `getBoundingClientRect()`. So the crop, model input and saved photo follow automatically, with no camera-code change.
  - This must be confirmed on device; it's the main assumption.
- **Layout:** Tailwind's `landscape:` / `portrait:` variants (Tailwind 3.4, already installed) in `src/app/capture/page.tsx`:
  - **Portrait:** unchanged.
  - **Landscape:**
    - overlay becomes `flex-row`;
    - frame area `flex-1`, centered, with nothing else stacked above it;
    - frame size `min(86svh, 58vw)`. `svh` is the *small* viewport height, so the frame still fits when Safari's toolbar is showing (iOS 15.4+);
    - right column (`w-[38%] max-w-xs`) holds the progress bar, manual-only banner, angle name, instruction text, status line, Capture Anyway, Skip (added by the guidance spec) and the manual-capture hint;
    - gradients become left-to-right for the column.
  - **Frame size:** the inline `style.width` (`page.tsx:212`) must be removed, because inline styles beat classes. Use a class pair instead: `w-[min(88vw,56vh)] landscape:w-[min(86svh,58vw)]`.
  - **Safe areas:** no new utilities. Without `viewportFit: 'cover'`, Safari already insets the page from the notch in landscape.
  - **Hardening:** `getCoverSourceRect` clamps width and height separately, so a frame partly off-screen would give a non-square or shifted crop. Clamp to a square that stays inside the video.
  - **Desktop:** desktop browsers are landscape, so dev and desktop will show the landscape layout. That's expected.
- **Cancel the hold on rotation:**
  - new reducer action `CANCEL_HOLD`: `locked` → `detecting` with 0 frames; any other state unchanged;
  - the capture page dispatches it on an orientation change (`matchMedia('(orientation: landscape)')` `change`);
  - `useCaptureSession` exposes `cancelHold()`, dispatched through `dispatchTracked` so in-flight frames see it.

## Implementation Details

- `src/core/capture/types.ts`: add `{ type: 'CANCEL_HOLD' }` to `CaptureSessionAction`.
- **Order:** land after the recognition spec. With the rotation lock off, the page rotates and the model sees an upright toe-box frame again, so the toe box needs `testRotations` in place first.

```ts
// CaptureSession.ts
case 'CANCEL_HOLD':
  return state.captureState.status === 'locked'
    ? { ...state, captureState: { status: 'detecting', confidence: 0, framesAtThreshold: 0 } }
    : state;
```

```tsx
// capture/page.tsx
useEffect(() => {
  const mq = window.matchMedia('(orientation: landscape)');
  const onChange = () => cancelHold();
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}, [cancelHold]);
```

- `matchMedia` alone is enough: it fires on every orientation change in both target browsers. No `screen.orientation` branch is needed.
- The `GuideOverlay` API doesn't change; only the `className` passed to it does.

## Testing Approach

1. **Reducer:** `CANCEL_HOLD` from `locked` gives `detecting` (0 frames); from `detecting` or `captured` the state is unchanged. Added to the scratchpad hold checks.
2. **Playwright, fake camera, blocked model:**
   - **Portrait 390×844:** layout unchanged; the frame is still 88% of the width.
   - **Landscape 844×390:**
     - frame is square, at least 300 px, and fully inside the viewport;
     - name, instructions and Capture Anyway are visible without overlapping the frame;
     - manual capture saves a square crop matching the frame.
   - **Rotate mid-run** (resize 390×844 → 844×390): no errors; the frame re-measures and the next manual capture matches the new frame.
   - **Limit:** the fake camera keeps landscape frames when the window resizes, so this doesn't test the camera stream rotating. That part is device-only.
3. **Build:** `tsc`, lint and build pass.
4. **Device (Beems, iPhone, rotation lock off):**
   - turn to landscape on any step: the layout switches, the silhouette reads correctly, and the saved photo is upright;
   - turn mid-countdown: the countdown cancels.
   - **Device-only assumption to confirm:** iOS swaps the camera stream to landscape when the page rotates, and react-webcam doesn't restart it.

## Open Questions

1. **Rotation lock (needs Beems's call).**
   - With the OS rotation lock on (common on iPhone), the page can't rotate. Turning the phone then gives today's behavior: sideways UI and a sideways saved photo.
   - Detecting the physical orientation needs iOS's motion-sensor permission prompt (`DeviceOrientationEvent.requestPermission()`, on a tap). With it, we could rotate the saved photo, or show a "turn off rotation lock" hint.
   - **Recommendation:** ship this spec without it, and decide after Beems tries landscape on device.

## Future Improvements and Enhancements

**Out of scope for this implementation.**
- Motion-sensor orientation detection, to straighten saved photos under rotation lock, or hint at it.
- Landscape-tuned layouts for review and success.
- A non-square landscape frame for wide angles (sides, box) if a square crop proves limiting.
- Orientation-robust recognition on every angle via a retrain with rotation augmentation (recognition spec, Future).

## References

- Device run 2 toe-box note: `test-captures/20261207-115359/run.md`
- `src/core/camera/frameUtils.ts` (`getCoverSourceRect`, `captureVideoRegion`)
- Tailwind orientation variants: `portrait:` / `landscape:` (Tailwind 3.x)

---

## Amendment: floating controls, full-width camera (Beems, 2026-12-07, device test round 3): validated (re-validation minor changes applied); implemented 2026-12-07

**Problem.** Beems: "if I'm turning my phone sideways for a landscape capture, I don't want 40% of the width of the screen to then be occupied by the UI … floating overlay buttons directly on the camera viewport so that the full width … is dedicated to the camera." His landscape photo (box back, run `20261207-125104`) also saved at 643 px, against 950 px in portrait.

**Change (landscape only; portrait unchanged):**
- **No side column.** The camera stays full-bleed and the overlay has no opaque panels.
- **Frame:** centered in the full viewport, square, `min(90svh, calc(100vw - 27.5rem))`. That's height-limited on phones (351 px at 844×390), and the gutters always fit a `w-52` pill plus the 12 px inset.
- **Floating controls**, translucent `bg-black/50` pills with `backdrop-blur`, placed in the areas left and right of the frame:
  - **top-left (header group):**
    - progress, the existing `ProgressBar`, in a pill with a fixed `w-52`; the "captured/N" count is hidden in landscape so the dots don't collapse;
    - below it, the manual-only banner as a compact pill ("Manual capture only"). It's *not* top-center: there's only ~17 px above the frame there, and it would overlap;
  - **bottom-left:** the angle name and instruction, in a pill (`w-52`; its portrait `mb-6` is dropped in landscape);
  - **right edge, vertically centered:** Capture Anyway, Skip, and the manual-capture hint, stacked, in a `w-52` block;
  - **inside the frame, bottom:** the "Hold steady" status.
- **Implementation:**
  - the grid placement becomes `landscape:` absolute positioning;
  - the header group is `landscape:absolute landscape:left-3 landscape:top-3`;
  - the footer gets `landscape:contents`, and its children are positioned on their own: the name block at `landscape:absolute landscape:left-3 landscape:bottom-3`, the buttons block at `landscape:absolute landscape:right-3 landscape:top-1/2 landscape:-translate-y-1/2`;
  - drop the `landscape:bg-black/50` panels and gradients;
  - pills get `landscape:bg-black/50 landscape:rounded-2xl`.
- **Resolution diagnostic:**
  - record the camera stream size at capture (`video.videoWidth × videoHeight`) as an optional `CapturedImage.sourceSize`;
  - set it in the page's `handleAngleCapture` before `addCapture`, which runs right after the frame grab in both auto and manual capture;
  - add it to the test-run export.
  - The frame is still height-limited (90svh vs 86svh before, about 5% larger), so the full-width UI alone won't fix the 643 px photo. Diagnose first.

**Testing:**
- **Playwright, 844×390:**
  - frame at least 340 px, centered (±2 px);
  - no control overlaps the frame;
  - all controls visible;
  - manual capture works;
  - portrait checks unchanged.
- **Export:** includes `sourceSize`.
- **Device:** Beems confirms the controls are usable and the camera reads as full-width.

**Open question for Beems (not blocking):** should landscape photos stay **square** (today, matching portrait and the review grid) or use a **wider** frame? Wider would need a separate model crop and a listing-format decision.
