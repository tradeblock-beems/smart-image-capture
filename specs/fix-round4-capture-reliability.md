# Round 4 fixes: before/after toggle, black auto-captures, landscape "jumping"

- **Status:** Implemented 2026-12-07 (validated; minor changes applied); deployed 2026-12-07
- **Authors:** Claude (with Beems), 2026-12-07
- **Related:** `specs/feat-touch-up.md`, `specs/feat-landscape-capture.md`

## Overview

Three items from Beems's device test after the round-3 deploy:
1. **Touch-up step:** a toggle to flip between originals and touch-ups.
2. **One "auto-captured" photo was black:**
   - stop it happening;
   - never auto-save a black frame;
   - record enough to confirm the cause.
3. **Landscape "jumping":** the view jumps as if re-centering. Nothing in the app re-centers, so record which camera and lens is in use before changing behavior.

## Problem Statement

1. Beems: "there's no obvious way for you to unapply it to see the difference if you miss the initial moment where it animates."
2. **Black photo.** One photo was reported "auto-captured" but is black on review. No zip is available yet. Leading hypothesis is iOS Safari's total canvas-memory cap:
   - `captureVideoRegion` creates a new canvas for every frame (15 fps, ~950×950);
   - so do `resizeImageData` (model input) and `rotateImageData`;
   - iOS releases canvas backing stores lazily, and past the cap new canvases come out blank;
   - a blank canvas gives an all-zero `ImageData`, which encodes as a black JPEG.
   - The model can still score a black frame highly for some angles (dark interior, black box), so auto-capture fires.
3. **Landscape jumping.**
   - The app doesn't re-center; the frame and crop are static CSS.
   - react-webcam doesn't restart the stream on re-render: it compares constraints as JSON (`react-webcam.js:215`).
   - **Validation note:** past the cap, WebKit's `getContext('2d')` returns `null` rather than a blank canvas. In this code that skips the frame or errors; it wouldn't save a black photo. The likelier cause is drawing a stalled or not-yet-decoded video frame (e.g. around an orientation change); `readyState === 4` doesn't prevent that. Reuse and the guard stay; the guard records alpha to tell the two apart.
   - **Leading hypothesis:** on iPhone Pro models, Safari's `facingMode: environment` opens the multi-lens virtual camera, which auto-switches lenses (wide ↔ ultra-wide/macro) as the subject distance changes, showing up as a reframe.
   - Needs evidence before changing anything, because forcing the plain wide lens would lose close focus (size label, macro).

## Goals

- The touch-up step has a clear Original / Touch-up toggle once the animation has played. The default is Touch-up; the toggle doesn't change the choice.
- No new canvas per frame in the capture hot path.
- Auto-capture never saves a near-black or near-uniform frame. Manual capture is unaffected (SC1).
- Test-run exports record the camera's track settings and label (lens), so the next device run can confirm or rule out lens switching.

## Non-Goals

- Changing the camera, lens or zoom (pending evidence).
- Any quality gate on manual capture.
- Blur detection or other quality gates.

## Technical Approach

### 1. Before/after toggle (`src/app/touch-up/page.tsx`)

- Once `askChoice` is true, show a two-option segmented control above the grid: "Original" | "Touch-up".
- It drives `showAfter` (crossfade 0.25 s after the first reveal) and starts on Touch-up.
- `role="radiogroup"`, plus `aria-checked` on each option.
- The buttons still save the run choice; the toggle is preview only.

### 2. Black frames

- **Reuse canvases** in `src/core/camera/frameUtils.ts`:
  - module-level lazily created canvases (one for `captureVideoRegion`, two for `resizeImageData`);
  - resized only when dimensions change;
  - `getImageData` copies pixels, so reuse is safe for callers;
  - `rotateImageData` (once per capture) also reuses a pair;
  - every use resets the transform (`ctx.setTransform(1,0,0,1,0,0)`), because a reused canvas keeps its rotation;
  - readback canvases use `getContext('2d', { willReadFrequently: true })`.
- **Guard before auto-capture** (`useCaptureSession.processFrame`):
  - `isBlankFrame(imageData)`:
    - samples a 32×32 grid; Rec.601 luminance on a 0–1 scale;
    - blank if mean < 0.03 **or** std-dev < 0.01;
    - also reports whether the sampled alpha is all 0 (nothing drawn) vs dark real pixels;
    - Beems's size-label photo measures mean 0.30, std 0.22, so it's well clear;
  - blank frames skip inference and dispatch `UPDATE_DETECTION` with confidence 0:
    - they can't start a hold;
    - 3 in a row cancel a running hold, so a blackout mid-countdown can't be followed by an instant capture;
  - the page grabs a frame only when the hook can process it (not in flight or capturing), which also cuts canvas work;
  - manual capture is untouched.
  - New export in `frameUtils.ts`.
- **Diagnostics:**
  - count blank frames per angle in the hook (a ref, reset when the angle changes);
  - record `blankFramesSkipped` and `blankAlphaZero` (whether any were undrawn) on the `CapturedImage`;
  - both go into the test-run export (md and json).

### 3. Camera diagnostics

- On capture, read `video.srcObject.getVideoTracks()[0]` for `label` and `getSettings()` (`deviceId`, `width`, `height`, `frameRate`, `zoom` if present).
- Store a compact string in `CapturedImage.cameraInfo`, set in the page's `handleAngleCapture` next to `sourceSize`. It includes the `enumerateDevices()` video-input labels, read once after permission, to learn whether a plain wide lens is selectable.
- **Limit:** iOS reports one virtual camera, so the label and deviceId stay the same while it switches lenses (WebKit 262416). This confirms the camera type, not the switching itself. Settings width/height may be in sensor orientation.
- Exported in `run.md` / `run.json`.

## Testing Approach

1. **Pure function:**
   - `isBlankFrame`: all-zero → true; uniform gray → true;
   - Beems's dark size-label photo → false; a normal photo → false.
2. **Browser (Playwright):**
   - **toggle:** after the animation, tapping Original shows originals (the touched-up overlay's opacity is 0) and Touch-up shows them again; the choice buttons still work;
   - **guard:** with the model blocked, manual capture still works;
   - **real-model frame loop:** 10 s with no errors;
   - **canvas reuse:** the count of created canvases stays constant over 200 frames (instrument `document.createElement('canvas')` with a counter).
3. **Build:** `tsc`, lint and build pass; earlier regression scripts still pass.
4. **Device (Beems):**
   - no black auto-captures across a full run;
   - the export shows `cameraInfo`; if the label shows a multi-lens virtual camera and the jumps continue, decide on lens choice next.

## Open Questions

None blocking.

## Future Improvements and Enhancements

**Out of scope for this implementation.**
- Lens choice (plain wide vs multi-lens) once evidence is in, possibly per angle (macro for the size label).
- Blur/sharpness gate for auto-capture.
- Move frame processing to an OffscreenCanvas / worker.

## References

- `node_modules/react-webcam/dist/react-webcam.js:207-229` (constraints compared as JSON)
- Beems's round-4 notes (2026-12-07)
