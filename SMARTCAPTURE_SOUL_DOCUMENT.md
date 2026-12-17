# SMART CAPTURE SOUL DOCUMENT
### Living State | v1.0 | December 2026

> This document is the OPERATING MANUAL for Smart Capture. It tracks the
> current state of the work. The constitution
> (`PROJECT_CONTEXT_SMARTCAPTURE.md`) holds the stable foundation.

---

## ⚠️ THE CONSTITUTION

**This Soul Document is tethered to:**

📄 **`PROJECT_CONTEXT_SMARTCAPTURE.md`** (repo root), which derives from
📄 **`../tradeblock-app/PROJECT_CONTEXT_TRADEBLOCK.md`** (parent).

### Document Hierarchy (Authority Chain)

1. **Parent constitution** wins on Tradeblock-wide questions
2. **`PROJECT_CONTEXT_SMARTCAPTURE.md`** = CONSTITUTION (what and why)
3. **`SMARTCAPTURE_SOUL_DOCUMENT.md`** (this file) = LIVING STATE (where we are now) and **the only roadmap**
4. **`.claude/agents/smartcapture-project-owner.md`** = BEHAVIORAL PROTOCOL
5. **`SMARTCAPTURE_CHANGES.md`** = CHANGE HISTORY (what changed, when, why)

### The One Principle

**Each fact lives in exactly one place.** Timeless facts go in the
constitution. Current state and the roadmap go here. Granular change
history goes in the CHANGES log. Routing goes in DOCMAP.

**Single-roadmap rule:** §02 below is the only roadmap. The phase table
in `specs/smart-capture-sdk-web-prototype.md` §10 is a closed record of
the prototype build, not a live plan. Never start a second ordered plan
anywhere else; point here instead.

---

## HOW TO USE THIS FILE

**For Beems:** read the Orientation Block before a session. When you're
not sure what to work on, go to §02. Before a product decision, check
§04 Open Questions and §05 Decision Log.

**For AI agents:** this file is your briefing.
1. Orient using the Orientation Block and the §03 Snapshot
2. Cross-reference the constitution for constraints (SC1–SC4 + parent
   IC#1–8) and the critical moments
3. Check the Decision Log before relitigating a settled question
4. Flag open questions you run into. Never answer them by assumption.
5. Never claim a measured number you didn't measure (SC2)

---

## ─── ORIENTATION BLOCK ──────────────────────────────────────

> *Read this first. Every time.*

**Product:** Smart Capture, ML-guided multi-angle photo capture for
Tradeblock listings
**Owner / Builder:** Beems
**Current Tier:** 🧁 **Core: device-tested on iPhone, not measured.**
The web prototype (9 Tradeblock-named photos, hold-to-capture, touch-up,
review/export) went through four rounds of Beems's iPhone runs in
December 2026. Its last full run auto-captured 9/9. Rates, latency and
Android are not measured.
**Last Updated:** 2026-12-17
**Current focus:** **native port into the Tradeblock app (Q2 = C), spike
first.** Handoff: `docs/handoff/tradeblock-native-port-kickoff.md`.
**Next milestone:** C0 in §02, the native compatibility spike.

**One-sentence framing:** We have a working-looking prototype and an
offline accuracy number. We don't yet know whether it works in a
trader's hand.

> **For the full vision, constraints, and tier definitions:** read
> `PROJECT_CONTEXT_SMARTCAPTURE.md`.

---

## ─── 01. CONSTITUTIONAL REFERENCES ─────────────────────────

Read the constitution for:
- **Mission, what this is NOT**: §00 · **Why it exists**: §00A
- **Users (parent personas, in the act of listing)**: §02 / §02A
- **Integrity Constraints SC1–SC4**: §04 (plus parent IC#1–8)
- **Critical Moments**: §05 (it took the photo itself / finishing the set)
- **Tiers**: §06 · **Risks R1–R6**: §09 · **Decisions SC-D1–D6**: §10

### Quick recall for daily decisions
- **SC1:** guide, never gate. Manual capture is always reachable.
- **SC2:** honest detection. No fake model, no unmeasured numbers.
- **SC3:** on-device. Training photos never get committed.
- **Production posture:** parent calibrated paranoia. The app is
  client-only, but the data script reads Tradeblock production.
- **Decision-maker:** Beems.

---

## ─── 02. ROADMAP / ACCEPTANCE CHECKBOXES ───────────────────

### Tier Status

| Tier | Status |
|---|---|
| 🧁 Core: validated prototype | **In progress**: built 2025-12-22, validation not started |
| 🎂 Complete: capture inside Tradeblock | Not started; blocked on Q2 (integration path). Work map: `docs/planning/tradeblock-integration-readiness.md` |
| 🎊 Compounding: improves with every pair | Not started |

### Core roadmap (in order)

**V1 — Prove it builds and runs** *(next)*
- [x] `npm install && npm run build` succeeds; `npm run lint` clean (2026-12-04; lint had never been configured, `.eslintrc.json` added)
- [x] Pre-device fixes: no confidence % in UI or ARIA (work map ML-3); auto-capture stores the frame that met the threshold (ML-2 timing fix only; no threshold or logic changes) (built 2026-12-04; not yet exercised with a camera)
- [ ] Full flow runs on desktop Chrome with the real model (not placeholder). Partial 2026-12-04: the real model loads and detection runs on `/capture` in headless Chromium with a fake camera; manual capture works. Auto-capture with a real shoe is not yet exercised.
- [x] Deployed over HTTPS (Railway): https://smart-capture-production-e34264c6.up.railway.app (2026-12-04; project `smart-capture`, workspace 33 Strategies LLC, deployed with `railway up` from the working tree, not git-connected). Real model loads there in headless Chromium; phone reachability is checked in V2

**V2 — Device validation (spec §8.1 checklist + §11 criteria)**
- [x] iPhone Safari: full session completed (Beems, 2026-12-07, run `20261207-125104`: 9/9 auto-captured; informal, not a rate)
- [ ] Android Chrome: full 7-angle session completed
- [ ] Camera permission flow: grant, deny, revoke
- [ ] Auto-capture triggers on each required angle (record per-angle results)
- [ ] Manual fallback appears on time; manual-only mode recovers from ML failure
- [ ] Review → retake works; skipping the optional box angle works
- [ ] All 8 captures survive to the review screen on iPhone Safari (localStorage quota; see §03 At Risk)

**V3 — Measure (record source, device, date per SC2)**
- [ ] Per-angle on-device auto-capture success rate (Moment 1)
- [ ] Auto-capture false-positive rate (R5; spec target < 10%)
- [ ] Time to interactive, model load time, inference latency (spec §6.1)
- [ ] Session completion rate / where users stall (Moment 2)
- [ ] Preprocessing parity checked in the browser on Beems's own golden photos before recording V3 numbers (ML-1 / SP-5, browser half)

**V4 — Decide**
- [ ] Side angles: accept, fix (Q4), or redefine (Q3), informed by the SP-10 side-label audit
- [x] Integration path into the Tradeblock app (Q2): native port (C), spike first (Beems, 2026-12-17)
- [ ] Beems signs off Core → Complete

### Complete roadmap (in order; starts after V4 unless Beems moves in-context testing earlier, Q8)

> 2026-12-17: Beems started the native work before V3/V4 finished. V3
> measurements still matter as the browser baseline (R2) but no longer gate C0.

**C0 — Native compatibility spike** *(next; handoff §6)*
- [ ] SP-1 build, SP-2 Android native libraries, SP-3 inference in `onFrame`, SP-4 delegates passed on a throwaway main-app branch; SP-6/SP-7 if cheap; results in CHANGES with device / build / date
- [ ] `.tflite` fp16 exported in this repo, with golden-image parity vs Keras on Beems's own photos (ML-1 / SP-5)

**C1 — Ready for in-context testing (flagged, internal only)**
- [ ] Angle ↔ Tradeblock `files.type` contract decided: sides (Q3), box, cover photo, provenance (Q5, Q11)
- [ ] Integration path chosen (Q2); the path's surface built behind a flag that's off by default (work map §3.4, §3.6)
- [ ] Detection ready for in-context use: preprocessing parity proven with golden images, ring shows dwell progress (no percentage), minimum decision stack in place, and false-positive rate measured with that logic (work map ML-1–ML-4, P4; R5)
- [ ] If Q2 includes native (C): compatibility spike SP-1–SP-7 passed and recorded in CHANGES
- [ ] Captures land in a real closet item through the existing upload path, with SC1 escapes (manual shutter, library import, manual-only) reachable
- [ ] Test environment chosen (Q9) and test-data cleanup planned
- [ ] Build on Beems's phone (dev client or preview build)
- [ ] In-context analytics events defined: capture method per angle (auto / manual / manual-only), time per angle, retake-after-auto, abandon point, model + logic version, measured latency/fps; no images (SC3)

**C2 — In-context test**
- [ ] Beems completes N pairs in the Tradeblock app; results recorded in Validation results with device / build / date
- [ ] In-context numbers compared with the browser baseline from V3 (R2)
- [ ] On-device latency p50/p95, effective fps and 5-minute thermal behavior recorded on a mid-range Android and an older iPhone (paths A/C)

### Validation results

| Criterion | Target | Measured | Device / build / date |
|---|---|---|---|
| Offline model accuracy | > 70% | 72.35% (405 val images) | Offline eval, `models/evaluation_results.json`, 2025-12-22 |
| Side-left / side-right F1 | — | 0.54 / 0.41 | Same offline eval |
| Everything else in spec §6.1 / §11 | see spec | **not measured** | — |

---

## ─── 03. CURRENT STATE SNAPSHOT ────────────────────────────

> *The most time-sensitive section. Update when work ships.*

**Last Updated:** 2026-12-04
**Overall health:** **Built, not verified.** Code complete for the
prototype scope; no recorded device testing; the build hasn't been
re-run since 2025-12-22 (no `node_modules` present on 2026-12-04).

### What's Working (Validated)
- Offline model eval: 72.35% overall; sole (F1 0.87), box (0.86) and
  size-tag (0.78) are strong.

### What's Built (Assumed, Not Yet Validated)
- End-to-end flow: landing → capture → review → success (`src/app/`)
- Capture state machine with auto-capture (0.55 threshold, 3 frames),
  5 s manual fallback, manual-only mode after 5 inference errors
- Real TFJS model wired in via the sneaker profile
- ARIA labels, haptics, Railway config
- All 43 Simple Task Master tasks are marked `done`. That is
  self-reported, not verified.

### What's In Progress
- Nothing active. Workspace triad + DOCMAP established 2026-12-04.

### What's Blocked
- **Re-fetching training data:** `scripts/fetch_sneaker_training_data.py`
  loads its `.env` from `~/Desktop/code-projects/tradeblock-cursor/`,
  which no longer exists. (Uncommitted local edit fixes only
  `OUTPUT_DIR`.)

### What's Broken or Problematic
- **Side classes are noisy, not just mirrored** (SP-10, 2026-12-04): see
  `SMARTCAPTURE_CHANGES.md`. Only ~30% of val side images are clean single-direction
  side views. 5 identical images are labeled in both classes, and same-class duplicates
  leak across train/val. `preprocess.py` ignores EXIF rotation (41% of side images
  are sideways in training).
- **README claims things that don't exist:** `src/profiles/sneakers/config.ts`,
  `src/core/ml/config.ts`, `docs/demo.gif`, `LICENSE`, PyTorch training,
  and benchmark numbers with no recorded measurement (SC2).
- **Spec header** still says "Phase 2 Complete" although Phase 3 shipped.
- **Dates:** ideation doc and spec say 2024-12-22; git says 2025-12-22.
  Git is authoritative.
- **No automated tests.**

### What's At Risk
- **Side-left / side-right** (R3): weakest classes, mostly confused with
  each other. Hypothesis (unverified): Tradeblock's `inner`/`outer` photo
  types encode medial/lateral, not facing direction, so the labels are
  inconsistent across left and right shoes. Supporting evidence
  (2026-12-04, code/config): the profile's guide text asks for "toe
  pointing right" for side-left (`sneaker.profile.ts:61`), while training
  labels come from `inner`. Those agree only for left shoes. In the
  offline confusion matrix, side-right is predicted as side-left 21 of 45
  times (15 correct).
- **0.55 threshold** (R5): lowered from 0.75 to suit the model; the
  false-positive rate has never been measured.
- **Train/serve mismatch** (R2): trained on uploaded photos, run on live
  frames.
- **Captures may silently vanish on mobile:** `src/lib/storage.ts` saves
  all captures as base64 JPEG (up to 1280×720, quality 0.9) into one
  `localStorage` key and swallows quota errors with `console.error`.
  Eight photos can approach Safari's ~5 MB limit. Spec §7.1's "Cannot save
  photos" message isn't implemented. Unverified; check in V2.

### Housekeeping flagged for Beems (not yet done)
- `knowledge-blocks/` and `basic_capabilities/` are copies of
  Tradeblock-wide material that also lives in `../tradeblock-app/`. They
  will drift (one-fact-one-place).
- `spec-docs-examples/` (untracked) holds byte-identical copies of
  `docs/ideation/sneaker-angle-capture-system.md` and
  `specs/smart-capture-sdk-web-prototype-tasks.md` (verified 2026-12-04
  with `cmp`). Probably saved as examples for another project.

---

## ─── 04. OPEN QUESTIONS ─────────────────────────────────────

| # | Question | Blocks | Raised |
|---|---|---|---|
| Q1 | Does Beems accept the draft constitution (SC1–SC4, the two critical moments, tiers, R1–R6)? Drafted by Claude 2026-12-04. | Treating the constitution as authoritative | 2026-12-04 |
| ~~Q2~~ | **Decided 2026-12-17: native port (C), spike first** (§05). Original question: How does capture get into the Tradeblock app? Options mapped in `docs/planning/tradeblock-integration-readiness.md` §2: (A) WebView hosting the prototype, (B) a route in Tradeblock's web app, (C) native RN port with an on-device runtime, (D) guided sequence with no model. Combinations possible. C tensions SC-D1/SC-D4. | Complete tier scope; how much prototype UI is worth polishing (R1) | 2026-12-04 |
| Q3 | Side angles: (a) keep two classes but accept either at capture time (runtime merge, no retrain) and assign `inner`/`outer` by user tag or instruction; (b) relabel to facing direction (toe-left/right, observable in one frame), retrain, and fix which shoe is photographed so the direction maps to `inner`/`outer`; (c) redefine as medial/lateral (weakly observable in one frame, likely accuracy cap); or (d) a single "side" class captured twice. Technical input: work map C2 and SP-10. | Retraining; SC-D5 | 2026-12-04 |
| Q4 | Is 72% offline accuracy (weak sides) good enough to put in front of users, or does the model get fixed first? Answer after V3 measurements. | V4 | 2026-12-04 |
| Q5 | Tradeblock's vocabulary is verified (`files.type`, free-form, client-defined): `outer, inner, top, bottom, back, front, sizeLabel, boxFront, boxBack`. Still open: (a) sides, since inner/outer = medial/lateral, not facing direction (ties to Q3); (b) one `box` class vs. `boxFront`/`boxBack`; (c) which angle is the cover photo (order 0); (d) photo format/resolution for listings. | C1; anything that writes labeled photos | 2026-12-04 |
| Q6 | Should Smart Capture get a row in the parent triad (`../tradeblock-app/` DOCMAP and Soul Doc)? | Parent sync | 2026-12-04 |
| Q7 | Remove or keep the duplicated `knowledge-blocks/`, `basic_capabilities/`, and untracked `spec-docs-examples/`? | Doc hygiene | 2026-12-04 |
| Q8 | Is testing inside the Tradeblock app part of Core validation (which would revisit SC-D4) or the first Complete-tier step? | Where C1 sits in §02 | 2026-12-04 |
| Q9 | Run in-context tests against staging (preview build) or production? Production writes publicly readable photos and real closet items. | C1 | 2026-12-04 |
| Q10 | Native app only, or Tradeblock's web add-to-closet too? How much listing happens on web? (Parent data question.) | Option B's value | 2026-12-04 |
| Q11 | Record auto vs. manual capture per photo? Analytics-only, or a schema field (needs a backend decision)? | C1, SC2 | 2026-12-04 |
| Q12 | For path C: bundle the fp16 `.tflite` (estimated ≈2 MB, unmeasured) with updates via EAS Update assets, or download it? What's the binary-size budget? (Paths A/B serve the model from the web host.) | Options A/C | 2026-12-04 |
| Q13 | Add to closet only, or the pre-shipping photo flow later too (same label vocabulary)? | Scope | 2026-12-04 |
| Q14 | `camera-screen/constants.ts` in main-app has an unused guided-step config (`ShoePhotoVariant`). Was guided capture tried before, and what was learned? | Avoid repeating a prior attempt | 2026-12-04 |
| Q15 | Should Tradeblock listings mark touched-up photos or let viewers see the original? Beems (2026-12-07): not proactively. Avoid scope creep, and wait to see whether users ask, on the expectation that lighting/color-only touch-ups won't prompt requests. | Nothing now; revisit if users ask | 2026-12-07 |

---

## ─── 05. DECISION LOG ───────────────────────────────────────

| Date | Decision | Rationale | By |
|---|---|---|---|
| 2025-12-22 | Ideation decisions locked (profile format, bundled model, 7+1 angles, sequential flow, web-first). Now SC-D1–D5. | `docs/ideation/sneaker-angle-capture-system.md` §6 | Beems |
| 2025-12-22 | Input normalization is `[0,1]` (divide by 255), not `[-1,1]` | Mismatch with training caused wrong predictions; fixed in `4ce9a922` | Build |
| 2025-12-22 | Confidence threshold lowered 0.75 → 0.55 | Accommodate 72% model; side angles rarely reached 0.75. False positives unmeasured (R5). | Build |
| 2025-12-22 | Manual fallback 7 s → 5 s | Faster escape on hard angles (SC1) | Build |
| 2025-12-22 | Manual-only mode is permanent for the session; error counter resets between angles | Avoid flapping; don't let errors on one angle trip the mode on another (`b6d74df7`) | Build |
| 2026-12-04 | Smart Capture derives from the Tradeblock constitution; purpose is the Tradeblock listing flow (SC-D6) | Beems direction | Beems |
| 2026-12-04 | Current focus is real-device validation before model or feature work | Beems direction; nothing has been measured on a phone | Beems |
| 2026-12-04 | Workspace triad + DOCMAP + project-owner and doc-keeper agents established, modeled on tradeblock-gpt | Beems direction | Beems |
| 2026-12-04 | First work: V1 on the code as it stands → ML-3 + capture-timing fix before V2 → V2 on device (Beems) with SP-10 running in parallel → ML-1/SP-5 browser parity before V3. The rest of ML-2 and SP-9 wait for the V3 baseline. | SC2: no % and no mismatched frame in front of a tester; R5: get a baseline before tuning; SP-10 informs V4/Q3 using local data only | Beems (on PO + tech-expert recommendation) |
| 2026-12-06 | Capture UX after first device test: (1) the on-screen capture frame is the real capture area (88% of screen width; model input and saved photo are both cropped to it); (2) auto-capture waits for a 3 s hold countdown (cancelled by 3 frames below threshold) instead of firing after 3 frames. Changed before the V3 baseline so V3 measures what will ship. | Beems's first test: captures fired before framing was finished; the guide outline didn't match the photo | Beems |
| 2026-12-07 | After device test round 1, no retrain: (1) both side steps accept any side view, because the model can't tell inner from outer and people shoot both the same way; (2) toe box also classifies rotated frames; (3) size label needs a score of 0.8; (4) the capture screen follows the phone into landscape. Specs are written and validated before technically involved work. Also: Tradeblock photo names and the 9-photo set (order unchanged; box front and back optional, with Skip); pair silhouettes drawn from real photos, toe-up; re-arm between steps that share model classes. | Beems's runs `test-captures/20261207-*` plus offline checks (`specs/feat-recognition-tuning-round1.md`) | Beems |
| 2026-12-07 | Touch-up (lighting and color only, on the phone):
- offered once after capture with an animated before/after;
- **on by default** for all photos, with a per-photo wand toggle on review;
- the original is always kept;
- no listing badge for now (Q15).

This overrides the research doc's conservative defaults. Also: motion-sensor auto-rotate (permission asked at Get Started), and landscape capture with floating controls over a full-width camera. | Beems's direction after device test round 3; `specs/feat-touch-up.md`, `specs/feat-auto-rotate-motion.md`, landscape spec amendment | Beems |
| 2026-12-17 | **Q2: Smart Capture goes into the Tradeblock Expo app as a native port** (VisionCamera v5 + on-device TFLite), starting with the compatibility spike SP-1–SP-4 before feature work. This amends SC-D1 (TFJS → TFLite for native, same weights) and closes SC-D4's web-first phase on iPhone evidence only (Android untested). | Prototype works on Beems's iPhone runs; native is the long-term product (readiness §2 tech input). Handoff: `docs/handoff/tradeblock-native-port-kickoff.md` | Beems |

---

## ─── 06. DOMAIN LANGUAGE ────────────────────────────────────

See constitution §12. Add terms there, not here.

---

## ─── APPENDIX: HOW TO UPDATE THIS FILE ─────────────────────

**This is the living state document.** It updates when work ships or a
decision is made. Line-level history goes in `SMARTCAPTURE_CHANGES.md`.

### Trigger an update when:
- **A roadmap item completes** → tick it in §02 *with evidence*, refresh §03
- **Something is measured** → add a row to §02 Validation results
- **An open question resolves** → move it from §04 to §05 with date and
  rationale; if foundational, also propose a constitution SC-D update
- **An assumption is validated or invalidated** → move it within §03
- **A constitution risk starts materializing** → note it in §03 At Risk
  with its R# ID
- **Focus shifts** → update the Orientation Block

### Update process
1. Snapshot first (most time-sensitive)
2. Resolved questions → Decision Log; new questions → Open Questions
3. Roadmap checkboxes + validation results
4. Orientation Block "Last Updated", tier, focus

### What does NOT belong here
- Vision, constraints, tier *definitions*, foundational decisions (constitution)
- File-by-file change history (CHANGES log)
- Task-level detail (specs, `.simple-task-master/`)
- How the code works (CLAUDE.md, specs)

---

*Soul Document v1.0: Smart Capture*
*Maintained by: Beems (with smartcapture-project-owner proposing updates)*
*Companion files: PROJECT_CONTEXT_SMARTCAPTURE.md, .claude/agents/smartcapture-project-owner.md, SMARTCAPTURE_CHANGES.md, DOCMAP.md*
