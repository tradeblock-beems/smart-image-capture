# Smart Capture — Claude Code Project Documentation

## 🧭 Project Owner & Context Triad (read first)

**Step zero:** Before meaningful work, check `DOCMAP.md`. If your task
matches a trigger cluster, read the linked doc(s). If it doesn't, run its
"Start Here" sweep before investigating fresh, and say what you found.
Subagents don't load this file, so every agent definition in
`.claude/agents/` carries its own copy of this rule. Keep it that way
when adding agents.

| File | Role |
|---|---|
| `PROJECT_CONTEXT_SMARTCAPTURE.md` | **Constitution:** mission, users, integrity constraints SC1–SC4, critical moments, tiers, risks, foundational decisions. Derives from `../tradeblock-app/PROJECT_CONTEXT_TRADEBLOCK.md`. |
| `SMARTCAPTURE_SOUL_DOCUMENT.md` | **Living state and THE roadmap:** current tier, focus, roadmap checkboxes, measured results, snapshot, open questions, decision log. Never create a parallel roadmap elsewhere. |
| `SMARTCAPTURE_CHANGES.md` | Dated change log. Add an entry with every meaningful change. |
| `DOCMAP.md` | Task-to-doc routing index. Update it in the same change whenever a doc is added, moved, or deleted. |
| `.claude/agents/smartcapture-project-owner.md` | Virtual Project Owner: session briefings, scoping checks, Soul Doc update proposals |
| `.claude/agents/smartcapture-doc-keeper.md` | DOCMAP owner; decides where new knowledge lives |

**Starting a session or unsure what's next?** Invoke `smartcapture-project-owner`.

**Relationship to Tradeblock:** Smart Capture is a Tradeblock project
(SC-D6) in its own repo, a sibling of `../tradeblock-app/`. The parent
triad's personas, integrity constraints and calibrated-paranoia posture
apply. Never edit the parent triad directly; propose changes. For
Tradeblock infra and data questions, use `../tradeblock-app/DOCMAP.md`.

---

## ⚠️ UNBREAKABLE RULES

1. **Never commit training images or anything from `training-data/`.**
   They are real Tradeblock users' photos (SC3, R4). The folder is
   gitignored; keep it that way, and never copy images into `public/`.
2. **Running `scripts/fetch_sneaker_training_data.py` is an
   interrupt-the-human action.** It reads Tradeblock production GraphQL
   and downloads user media. Ask Beems first, every time.
3. **No fake confidence (SC2).** Never ship the placeholder model in a
   user-facing path, and never write accuracy/latency/load-time numbers
   into docs or UI unless measured (state device, build, date).
4. **Guide, never gate (SC1).** Don't remove or delay the manual capture
   path or manual-only mode.

---

## Overview

Next.js 14 web prototype of ML-guided multi-angle sneaker photo capture.
A MobileNetV3-Small classifier (TFJS, in-browser) recognizes which of 8
model classes the camera sees; the flow walks 9 photo steps named as in the
Tradeblock app (7 required, 2 optional box shots with Skip). Only the pixels inside the on-screen capture frame
are classified and saved. Each angle's score comes from its profile entry:
it can sum several model classes (both side steps accept either side class),
take the best of rotated copies (toe box), and override the 0.55 bar
(size tag: 0.8). When the score clears the bar for 3 consecutive frames, a
3 s hold countdown starts; 3 frames below cancel it (so does rotating the
phone); the photo is taken when the countdown completes. A step that shares
model classes with the previous one (Outer → Inner sides, box front → back)
re-arms first: the score must drop before it can auto-capture. The capture screen
has a landscape layout (floating controls over a full-width camera). Photos taken
with the phone upside down or sideways are straightened at save using the motion
sensor (permission asked at Get Started). After the last photo, a touch-up step
(lighting and color only, on by default) shows before → after; review has a
per-photo wand toggle. Touched-up images are rendered on demand, never stored.

```
src/core/       reusable engine: camera, ml, capture (state machine), ui, hooks
src/profiles/   object profiles (only sneakers): angles, model, thresholds
src/app/        screens: landing, capture, review, success
src/lib/        storage (localStorage), utils
public/models/sneaker-angles/   TFJS model + labels.json
public/models/sneaker-angles-tflite/  fp16 .tflite for the native port (export_tflite.py)
scripts/training/               Python pipeline: preprocess → split → train → evaluate → export
```

## Commands

```bash
npm install
npm run dev      # http://localhost:3000 (camera needs localhost or HTTPS)
npm run build
npm run lint
```

No test suite exists yet. Training deps: `scripts/training/requirements.txt`.

---

## Known Gotchas

Canonical home for these; DOCMAP points here.

- **Normalization is `[0,1]`** (pixel / 255), matching training's
  `rescale=1.0/255`. `[-1,1]` produced wrong predictions once (fixed in
  `4ce9a922`). See `src/core/camera/frameUtils.ts`.
- **Label order matters.** Model output indices follow
  `public/models/sneaker-angles/labels.json` and the profile's
  `classIndex` values. Retraining that changes order breaks the mapping
  silently.
- **Thresholds live in the profile**, not in components:
  `src/profiles/sneakers/sneaker.profile.ts` → `detection`. The README's
  `config.ts` paths don't exist.
- **`inner`/`outer` ≠ `side-left`/`side-right`.** The fetch script maps
  Tradeblock's `inner` → `side-left` and `outer` → `side-right`. Inner/outer
  are medial/lateral sides, so a left shoe's inner view and a right shoe's
  inner view face opposite directions. Suspected cause of the weak side
  classes (R3); verify before retraining. Since 2026-12-07 the capture steps
  are `outer-sides` / `inner-sides`, and both accept either side class
  (`classIndices: [4, 5]`), so the mapping doesn't affect capture, only
  retraining. Step ids ≠ model labels: `labels.json` keeps `side-left`/
  `side-right`/`box`; don't rename them.
- **About half the training images were fed sideways.** `preprocess.py`
  ignores EXIF orientation (38–58% per class). The toe-box class scores
  upright toe boxes low, which is why the toe step classifies rotated copies
  (`testRotations`). Fix in the next retrain: EXIF-correct and augment rotations.
- **The fetch script's `.env` path is dead.** It calls
  `load_dotenv('/Users/AstroLab/Desktop/code-projects/tradeblock-cursor/.env')`,
  and that directory no longer exists.
- **Manual-only mode is permanent for the session** by design; the error
  counter resets on angle transitions (`b6d74df7`).
- **Don't create canvases per frame.** iOS Safari caps total canvas memory and
  frees canvases lazily. The hot path (`captureVideoRegion`, `resizeImageData`,
  `rotateImageData`) uses shared scratch canvases in `frameUtils.ts`, and every
  use resets the transform.
- **Blank frames never auto-capture.** `isBlankFrame` (mean < 0.03 or std
  < 0.01, Rec.601, 0–1) skips inference and counts as a miss, so a blackout
  cancels a hold. Manual capture is unaffected.
- **iPhone rear camera = multi-lens virtual camera.** Safari's
  `facingMode: environment` can auto-switch lenses (wide ↔ ultra-wide/macro)
  as distance changes, which looks like the view jumping. The label stays the
  same (WebKit 262416). Exports record `cameraInfo`; lens choice is pending
  evidence.
- **The README is unreliable** (wrong file paths, PyTorch, unmeasured
  benchmarks, missing LICENSE/demo.gif). Check the code.
