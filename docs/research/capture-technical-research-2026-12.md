# Capture Technical Research (December 2026)

**What this is:** a point-in-time research synthesis on the three technical
pillars of Smart Capture: (A) on-device angle recognition, (B) camera + ML
integration in the Tradeblock Expo app, (C) guided auto-capture UX. It's the
evidence base behind `.claude/agents/smartcapture-tech-expert.md`.

**How it was produced (2026-12-04):** three parallel web-research passes,
roughly 8, 29 and 14 searches. Most findings come from search-result
summaries and package READMEs, not full-paper reads. Tags: **[S]** sourced
(URL given), **[V]** vendor self-claim, **[I]** inference, **[U]** unverified
for our exact versions, **[GAP]** looked for and not found.

**Shelf life:** Section B is version-sensitive and will go stale fastest.
Re-verify package versions before acting on it. Quotes came from summaries;
check the source before reusing one verbatim.

**Not here:** current project state and decisions (Soul Doc), or product
scope (constitution). This doc informs those; it doesn't decide them.

---

## Baseline we researched against

- Web prototype: Next.js 14 + TensorFlow.js; MobileNetV3-Small, 8 classes,
  224×224, `[0,1]` input, ~4.4 MB; auto-capture at softmax ≥ 0.55 for 3
  consecutive frames; manual fallback at 5 s.
- Offline val 72.35% (405 images). Side-left F1 0.54, side-right F1 0.41,
  mostly confused with each other. `train_v2.py` already disables
  horizontal flip.
- Target app stack (`../tradeblock-app/main-app/client/apps/native-expo`):
  expo ^54.0.13, react-native 0.81.4, expo-camera ~17.0.8,
  expo-image-picker ~17.0.8, expo-image-manipulator ~14.0.7,
  react-native-reanimated ~4.1.0, react-native-worklets 0.5.1,
  react-native-webview 13.15.0.

---

## A. Recognition models

### A1. Fix the labels before changing the architecture
- The side classes being confused *with each other* points to the label
  definition, not model capacity [I]. Tradeblock's `inner`/`outer` are
  anatomical (medial/lateral). A left shoe's inner view and a right shoe's
  inner view face opposite directions, so one label covers mirror images.
- Define side classes by **facing direction in the image** (toe-left vs
  toe-right), which is observable from a single frame. Medial/lateral
  needs shoe handedness [I]. Alternatively merge into one "side" class and
  prompt "toe pointing left/right" or accept either (fits SC1) [I].
- Relabel route: hand-label a few hundred → train a toe-direction
  classifier → auto-relabel → review disagreements → retrain. Or review all
  ~2,700 by hand (~1–2 s each with a contact-sheet tool) [I].
- Confident learning (cleanlab `find_label_issues` on out-of-fold
  probabilities) ranks suspect labels for review [S]
  (https://github.com/cleanlab/cleanlab, https://dcai.csail.mit.edu/2024/label-errors,
  https://arxiv.org/pdf/1911.00068). It assumes class-conditional noise. The
  systematic mirror problem won't be fixed by it, only surfaced [I].
- Flip augmentation must be label-coupled. After a facing-direction
  relabel, flip + swap side-left/side-right doubles side data. Flip
  consistency (flipped image → predicted direction inverts) is a cheap
  label sanity test [I].

### A2. Architecture: keep MobileNetV3-Small for now
- MobileNetV4 claims ~2× CPU speed over V3 [S] (https://arxiv.org/pdf/2404.10518).
  An independent study found MNv4-Conv-S *slower* than MNv3-Small on x86
  CPU (~59% at 1 thread) [S] (https://arxiv.org/pdf/2607.01984). No
  independent phone benchmarks were found, so it's unproven for our size class.
- EfficientNet-Lite vs MNv3: only anecdotal benchmarks [S] (dev.to,
  Raspberry Pi). No reason to switch.
- MobileCLIP image encoders on an iPhone 12 Pro Max: S0 1.5 ms, S2 3.6 ms,
  B 10.4 ms [S] (https://github.com/apple/ml-mobileclip). Linear-probe or
  fine-tune is possible.
- DINOv2 ViT-S/14: strong frozen features [S]
  (https://arxiv.org/pdf/2304.07193), but harder Core ML/TFLite export and
  likely slower on mid-range phones [I].
- **Diagnostic before any architecture change [I]:** frozen
  MobileCLIP/DINOv2 embeddings + logistic regression on the same split. If
  it beats 72%, features are the bottleneck. If it also stalls on the sides,
  it's the labels.
- Framing [I]: a classifier suits 8 coarse views. Detect → crop → classify
  only pays off if clutter or small-in-frame errors dominate. Pose or
  keypoint models are overkill. Embedding similarity to reference views is
  attractive for adding views without retraining.

### A3. Train/serve gap [I]
- The model is trained on finished listing photos (centered, lit) and runs
  on live frames (blur, partial views, hands, clutter, in-between poses).
- Mitigations: consented dogfood frame logging (SC3); a
  background/none/transition class; augmentation for motion/defocus blur,
  crops, occlusion, exposure/white balance, JPEG; hard-negative mining; a
  separate in-context evaluation set. Never report offline val as live (SC2).

### A4. Making auto-capture reliable
- **Temperature scaling** (one parameter, class-preserving; judge with
  ECE/reliability diagrams), fit on in-context data [S]
  (https://arxiv.org/abs/1706.04599).
- Raw softmax 0.55 over 8 classes is weak evidence. Choose thresholds from
  a precision-recall curve at a target precision (e.g. 95% of auto-captures
  correct), likely per class [I].
- **Margin rule:** top-1 minus top-2 ≥ m, which directly guards left/right
  confusion [I].
- **Open-set:** a background class + max-softmax/energy rejection [I].
- **Temporal:** EMA over the probability vector, hysteresis (higher bar to
  enter than to stay locked), keep the N-frame rule, reset the streak on a
  top-1 flip [I].

### A5. Quality gates [I]
- Blur: variance of the Laplacian on a downscaled grayscale ROI (~128 px),
  or gyro/motion magnitude. Exposure: luma mean + clipped-pixel fraction.
  Framing: guide-overlay overlap or a light detector. Thresholds must be set
  empirically per device. Run them in the frame processor beside inference.

### A6. Runtimes and deployment
- **LiteRT** is TFLite renamed; Keras → `.tflite` conversion is unchanged [S]
  (https://developers.googleblog.com/en/tensorflow-lite-is-now-litert/).
- **fp16** quantization is the default (half the size, accuracy nearly
  unchanged). int8 needs a live-like calibration set; recheck per-class F1
  after quantizing [I].
- **OTA model updates:** a versioned manifest + checksum + fallback to the
  bundled model; pin `labels.json` and profile `classIndex` to the model
  version [I].
- **Golden-image tests:** Keras vs TFLite vs on-device outputs must match
  (normalization, resize method, aspect handling, RGB order) [I].

### A7. Evaluation [I]
- Offline: per-class P/R/F1, confusion, ECE, per-class precision at
  threshold, plus a separate in-context set.
- On-device harness: replay recorded capture clips through the real
  pipeline; log p50/p95 latency, thermal behavior after N minutes, and
  decisions, on a mid-range Android and an older iPhone.

---

## B. Camera + ML in the Tradeblock Expo app ⚠️ version-sensitive

### B1. expo-camera 17 can't do real-time ML
`CameraView` + `takePictureAsync` + `onBarcodeScanned` only; no frame
processor, analyzer or Skia hook [S]
(https://docs.expo.dev/versions/v54.0.0/sdk/camera/). `skipProcessing` is
faster but can mis-rotate. Polling `takePictureAsync` isn't viable [I].

### B2. Recommended stack: VisionCamera v5 + fast-tflite (pending a spike)
- **react-native-vision-camera v5** (5.2.5, 2026-11-25), a Nitro rewrite.
  Its default worklet engine is `react-native-worklets`, which removes the
  old Reanimated conflict. The frame callback runs synchronously on the
  camera thread and can write Reanimated shared values [S]
  (https://margelo.com/blog/whats-new-in-visioncamera-v5;
  https://github.com/mrousavy/react-native-vision-camera/releases).
- Companion packages: `react-native-vision-camera-worklets`,
  `react-native-vision-camera-resizer` (GPU YUV→RGB),
  `react-native-nitro-modules` ≥ 0.37.2, `react-native-nitro-image` [S]
  (unpkg package.json files).
- `useFrameOutput({ pixelFormat: 'yuv', dropFramesWhileBusy, onFrame })`.
  `'rgb'` costs ~2.6× the bandwidth [S]
  (https://visioncamera.margelo.com/docs/frame-output).
- **react-native-fast-tflite 3.0.1:** Nitro-based. Core ML delegate on iOS
  (`enableCoreMLDelegate` / `['core-ml']`); Android `['android-gpu']` +
  `enableAndroidGpuLibraries`; NNAPI is deprecated on Android 15 [S]
  (https://unpkg.com/react-native-fast-tflite@3.0.1/README.md). **Its
  VisionCamera v5 integration is private**, and the README examples are
  v4-era, so we write the `model.runSync`-in-`onFrame` glue ourselves [U].
- Reference pattern: react-native-executorch's documented v5 pipeline
  (`useFrameOutput` + `useResizer` + synchronous worklet model call +
  `scheduleOnRN`) [S]
  (https://docs.swmansion.com/react-native-executorch/docs/extensions/camera-integration).
  It needs PyTorch `.pte` models, and its docs say RN 0.83+/Expo 55+ in
  places [U]. Use it as a pattern, not a dependency.
- **tfjs-react-native:** expo-gl ^7 pin and install failures on current RN.
  Not recommended [S]
  (https://discuss.ai.google.dev/t/issues-in-installing-tensorflow-tfjs-react-native-in-react-native-0-72-4/29602).
- Not researched: ONNX Runtime RN, ML Kit custom models, a custom Core ML
  native module (the fallback if fast-tflite is flaky) [U].

### B3. Compatibility unknowns (spike first)
- VisionCamera 5.2.5 on Expo 54 / RN 0.81: no explicit statement found [U].
- Whether VisionCamera v5 / Nitro 0.37 need worklets > 0.5.1 [U].
  Reanimated 4.1.x supports worklets 0.5–0.8 on RN 0.81 [S]
  (https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility).
- Pin Nitro versions (5.0.11 pinned 0.35.9; 5.2.x wants ≥ 0.37.2) [S].
  v4-era `vision-camera-resize-plugin` won't work on v5 [S/I].
- VisionCamera v5 has no Expo config plugin: set `ios.infoPlist` and
  `android.permissions` yourself, use a dev/EAS build (no Expo Go), and
  don't let expo-camera's plugin also own the permission strings [S/I].

### B4. Capture mechanics
- Photo output is separate from frame output, so photos are full-res
  while frames stream. `capturePhotoToFile` returns a path **without
  `file://`**. `focusTo`, `setFocusLocked`, native tap-to-focus (5.2.4),
  torch strength (5.0.10) [S]
  (https://visioncamera.margelo.com/docs/photo-output). Lens/macro
  selection, shutter latency and EXIF handling [U].
- **Always `dispose()` Frames, resizer outputs and Photos** (in `finally`),
  or the buffer pool stalls [S].
- Throttle inference to ~10–15 Hz. Continuous inference heats the phone [S]
  (ExecuTorch docs).

### B5. Haptics
- **iOS Taptic does nothing while the camera is active** (also in Low
  Power Mode or during dictation) [S]
  (https://docs.expo.dev/versions/v54.0.0/sdk/haptics/). VisionCamera 5.2.1
  added `allowHapticsAndSystemSoundsPlayback`, the likely fix, but its
  behavior isn't documented [U]. Test on device on day one.
- On the web, `navigator.vibrate` is unsupported on all iOS browsers [S]
  (https://caniuse.com/vibration). The prototype's iOS success cue must be
  visual (plus optional sound).

### B6. WebView as a stepping stone
- `mediaCapturePermissionGrantType` (iOS 15+; the default re-prompts),
  `allowsInlineMediaPlayback` (default false), string-only `postMessage` [S]
  (react-native-webview Reference.md). Android grants WebView camera only if
  the app already holds the OS CAMERA permission [S] (docs.vida.id).
- Verdict [I]: fine for a 1–2 week internal demo of UX and model behavior
  on real devices. It's a dead end for production: video-resolution
  captures, no native focus/lens/torch, heavy base64 handoff, awkward haptics.

### B7. Target architecture (provisional)
`<Camera outputs=[frameOutput(yuv, dropFramesWhileBusy), photoOutput]>` →
in `onFrame`: GPU resize to 224 RGB → `[0,1]` → `model.runSync` → smoothing,
gates and N-frame logic in the worklet → write a shared value for the ring →
`dispose` in `finally` → on capture, `scheduleOnRN(capturePhotoToFile →
haptic → expo-image-manipulator)`. Keep the manual button, 5 s fallback and
inference error counter (SC1).

---

## C. Guided auto-capture UX

### C1. How the best flows work
- Apple HIG (calibration / Face ID): clear goal, visible progress, let
  people cancel, "immediately provide assistance if progress stalls." Face
  ID shows progress as segmented ticks [S]
  (https://developer.apple.com/design/human-interface-guidelines/ — calibration).
- ID-verification SDKs converge: live checks (framing, glare, blur, edges)
  → auto-capture → manual if auto stalls. Incode: short hints, never hide
  glare/blur/cut-off errors, don't cover the viewfinder [S]
  (https://developer.incode.com/docs/id-capture-design). VIDA offers an
  alternative after ~20 s [S]. Persona: coaching "does not mean the attempt
  has failed" [S].
- Apple Object Capture: a capture dial for set completeness + a small enum
  of hint states (too close, too far, moving too fast, low light) [S]
  (https://developer.apple.com/videos/play/wwdc2023/10191).
- Check-deposit anecdote: auto-capture fired while the camera was still
  focusing → gate on focus and stability, not just confidence [anecdote].
- Multi-angle commerce/inspection flows (eBay, GOAT, Lemonade, Solera) are
  sequential with an outline per step and per-step retake [S]. GOAT rejects
  unreadable SKU/size tags, so size-tag acceptance is about readability [S/I].

### C2. Recommendations, by critical moment
**Moment 1, "it took the photo by itself" [I unless noted]:**
1. The ring shows **dwell progress**, not raw confidence. Fire on
   confidence + stability + settled focus. Never show a percentage (SC2).
2. No countdown; fire instantly when the ring completes.
3. Confirm with a reduced-motion-safe flash + haptic where it works + a
   thumbnail fly-in to the progress strip.
4. Show a 2–3 s undo/retake chip after each auto-capture, and pause
   detection while it's up.
5. Use a fixed short hint vocabulary (too far, too close, too dark, hold
   steady, wrong view), one at a time, shown only after a stall and worded
   as coaching [S: Persona, Incode, HIG].

**Moment 2, "finishing the set" [I]:**
6. A segmented set-progress strip (7 + optional box) with thumbnails.
7. Review grid with per-tile retake; show auto vs manual without implying
   manual is lesser, and never label manual as verified (SC2).
8. Persist each capture immediately and resume at the first missing angle;
   surface storage failures (today they're swallowed: Soul §03).
9. Reseller fast path (a remembered quick/manual mode, "next pair" keeps
   the camera warm). Measure before building.

**Fallback and accessibility:**
10. The manual button is reachable by screen reader and keyboard from the
    first second, even if it appears visually after ~5 s (SC1). Announce
    state ("Heel captured. Next: left side") via a live region [I]. Pixel
    Guided Frame uses verbal cues + vibration [S]
    (https://support.google.com/accessibility/android/answer/14110054).
11. Provide reduced-motion variants of the ring and flash [S] (WCAG 2.3.3);
    never signal state by color alone [I].

### C3. What to measure [I]
Per angle: time-to-capture, capture method (auto / manual /
manual-only-mode), frames-to-trigger, manual button shown vs pressed, hints
shown, retakes, **retake-after-auto rate** (the key false-positive proxy),
skips. Per session: completion (7/7), time-to-complete, abandonment by
step, permission denials, manual-only entries, inference errors, device,
measured fps/latency. High auto + high retake-after-auto = false triggers.
High manual rate = the guided flow isn't earning its keep.

### C4. UX anti-patterns
Firing on confidence alone; a percentage or smooth "AI confidence" bar;
color-only state; hints worded as errors or stacked; UI over the
viewfinder; relying on iOS web vibration; gating progress on all angles;
strobing flash with no reduced-motion path; swallowed storage failures;
manual captures treated as lower-trust or as verified.

---

## Known gaps (worth closing later)
- No phone benchmarks for MNv4, EfficientNet-Lite or DINOv2-S, and none
  for MobileNetV3-Small inside RN. Measure ours.
- No published dwell/stability thresholds or countdown-vs-instant data;
  no per-photo or per-session time benchmarks.
- No teardown of CheckCheck, Legit App, Entrupy or GOAT capture flows.
  A hands-on screen-recorded teardown would close this.
- Core ML / ONNX Runtime Mobile not researched; blur and exposure
  thresholds unsourced; VisionCamera lens/EXIF behavior unverified.
