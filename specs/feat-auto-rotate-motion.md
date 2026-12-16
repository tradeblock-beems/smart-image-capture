# Auto-rotate saved photos using the phone's motion sensor

- **Status:** Implemented 2026-12-07 (validated; re-validation minor changes applied); deployed 2026-12-07
- **Authors:** Claude (with Beems), 2026-12-07
- **Related:** `specs/feat-landscape-capture.md` (Open Question 1: rotation lock), review-screen Rotate button (manual fallback, 2026-12-07)

## Overview

When a photo is taken, read which way gravity points relative to the phone. If the phone is upside down or sideways relative to the screen's layout, rotate the saved photo so it comes out upright. The Rotate button stays as the manual fallback.

## Problem Statement

- **Size label:** in all three device runs it was saved upside down. The practical way to shoot it is to put the phone into the shoe upside down, and iPhones never rotate the page to portrait-upside-down, so the photo keeps the phone's orientation.
- **Rotation lock:** with the iOS rotation lock on, a phone turned to landscape gives a sideways photo (landscape spec, Open Question 1).
- **No other signal:** the web page can't learn the phone's physical orientation without the Device Orientation API. On iOS Safari, that needs a one-time permission granted from a user tap (`DeviceOrientationEvent.requestPermission()`, iOS 13+). Android Chrome provides the events without a prompt.

## Goals

- Saved photos are upright whenever the phone is held upside down or sideways relative to the page.
- On iOS, ask for motion access once, from the existing "Get Started" tap.
- If permission is denied or unavailable, nothing changes; the manual Rotate stays (SC1).

## Non-Goals

- Rotating the model's input frame. Beems's size-label photos scored 0.94–0.99 at 0°/90°/270° offline (`scratchpad/predict_runs.py`, 2026-12-07), and the toe box already checks rotated copies. See Future.
- Correcting tilt (non-90° angles) or straightening.
- Native-app implementation. The camera library handles orientation there (see Future).
- Text-orientation detection (OCR).

## Technical Approach

- **New module `src/core/camera/deviceOrientation.ts`:**
  - `requestMotionPermission(): Promise<boolean>`:
    - calls `DeviceOrientationEvent.requestPermission` if it exists (iOS); otherwise resolves `true` when `DeviceOrientationEvent` exists;
    - **must be called synchronously at the start of a tap handler**, before any `await`.
  - `useDeviceRotation(): { current: 0 | 90 | 180 | 270 | null }`, a ref read at capture time:
    - subscribes to `deviceorientation`;
    - converts `beta`/`gamma` to the gravity direction in the screen plane;
    - returns the phone's rotation bucket, or `null` when it can't tell (phone near flat, or no events).
  - **Math** (W3C Device Orientation; consistent across Safari and Chrome, unlike `accelerationIncludingGravity`, whose signs differ by platform):

    ```ts
    // Gravity in device coordinates from Euler angles (degrees)
    const b = rad(beta), g = rad(gamma);
    const gx = Math.cos(b) * Math.sin(g);
    const gy = -Math.sin(b);
    const gz = -Math.cos(b) * Math.cos(g);
    if (Math.abs(gz) > 0.8) return null; // near flat (top down, soles): orientation ambiguous
    const deg = (Math.atan2(gx, -gy) * 180) / Math.PI; // 0 = upright portrait
    return bucket(deg, previous); // nearest of 0/90/180/270; keeps `previous` unless past it by 15° (hysteresis)
    ```

    `rotationFromEuler(beta, gamma, previous)` is pure. The hook holds `previous`. Clockwise convention: top of phone turned to the right = 90.

  - **Which way 90 vs 270 turns must be confirmed on device.** The test plan does that with a 4-orientation check.
- **Rotation applied at save** (the screen angle is deliberately *not* used: `screen.orientation.angle` / `window.orientation` conventions differ between iOS and Android, and a version based on them flipped unlocked landscape photos 180° in review):
  - **page is landscape** (`matchMedia('(orientation: landscape)')`): the page followed the phone, so correction = 0;
  - **page is portrait:** iPhones never go portrait-upside-down, so correction = the device rotation (clockwise). Scoped to iPhone (the test device): an iPad or Android phone that rotates the page to upside-down portrait would be double-rotated (Future);
  - device rotation `null` → no correction.
  - New sync `rotateImageData(imageData, 90 | 180 | 270): ImageData` in `frameUtils.ts`.
  - A rotation failure is caught and the unrotated photo is saved (SC1).
- **Wiring (one place: the hook):**
  - `useCaptureSession` gets `getSaveRotation?: () => 0 | 90 | 180 | 270`, called once per capture;
  - **auto path:** rotates the classified `ImageData`, then encodes;
  - **manual path:** the `captureFrame` option returns `ImageData | string | null`; the page returns the frame region's `ImageData`, which the hook rotates and encodes;
  - if the page falls back to `getScreenshot()` (a data URL), it's saved unrotated;
  - the hook sets `autoRotated` on the `CapturedImage` in both paths;
  - the page builds `getSaveRotation` from `useDeviceRotation` plus the landscape media query.
- **Recording:**
  - `CapturedImage.autoRotated?: 0 | 90 | 180 | 270` and `orientationReading?: { beta, gamma }` (raw values at capture), carried into the test-run export;
  - so device tests show what happened, and the flat cutoff (|gz| > 0.8, about 37° from flat) can be tuned. A phone pointed down into a shoe may fall inside it.
- **Permission flow:** landing `handleGetStarted` calls `requestMotionPermission()` first (not awaited before `getUserMedia`, to keep the user activation), then requests the camera as today. Denial is silent.

## Testing Approach

1. **Pure function** (scratchpad): `rotationFromEuler(beta, gamma, previous)`:
   - upright (90, 0, null) → 0;
   - upside down (−90, 0, null) → 180;
   - (0, 90, null) → 90;
   - (0, −90, null) → 270;
   - flat (0, 0) → null;
   - hysteresis: a reading at 50° stays 0 with previous 0, and gives 90 with previous null.
2. **Browser (Playwright, blocked model):**
   - dispatch synthetic `deviceorientation` events: upside down, then manual capture → the saved photo equals the source rotated 180° (pixel diff, as in the Rotate test);
   - landscape viewport (page landscape) plus a sideways reading → unrotated;
   - upright → unrotated;
   - flat → unrotated;
   - no events → unrotated.
3. **Build:** `tsc`, lint and build pass.
4. **Device (Beems):**
   - allow motion on Get Started;
   - capture the size label with the phone in the shoe upside down → saved upright;
   - with rotation lock on, landscape capture → saved upright;
   - top down and soles unaffected;
   - deny permission → behaves as today;
   - **both prompts appear** (motion, then camera) and the camera grant isn't lost: a WebKit report suggests one gesture may not cover both (unconfirmed).

## Accepted trade-offs (prototype)

- **Prompts:** two in a row at Get Started (motion, then camera).
- **Skipping Get Started:** opening `/capture` directly (reload, deep link) never asks for motion, so no auto-rotate that session; the manual Rotate covers it. If it bites in testing, add a one-tap "fix photo orientation" on the capture screen.

## Open Questions

None blocking.

## Future Improvements and Enhancements

**Out of scope for this implementation.**
- Handle page-upside-down portrait (iPad, some Android) via `screen.orientation.type === 'portrait-secondary'`.
- Rotate the model input with the same correction (useful under rotation lock for angles without rotated-copy checks).
- **Native app:**
  - iOS Core Motion device-motion and Android accelerometer readings need no runtime permission prompt (iOS's motion permission covers activity/pedometer data);
  - VisionCamera can set photo orientation from the device sensor, so the native app gets this behavior from the camera library;
  - confirm in the native spike.
- Prompt copy explaining why motion access helps, if denial rates are high.

## References

- W3C DeviceOrientation Event spec; WebKit `DeviceOrientationEvent.requestPermission()` (iOS 13+)
- Device runs `test-captures/20261207-*` (size label upside down in all three)
