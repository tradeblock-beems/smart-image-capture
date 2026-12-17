# PROJECT CONTEXT — SMART CAPTURE
# Version: 0.1 (DRAFT, pending Beems review) | December 2026
# Variant: PRODUCT (ongoing, no fixed endpoint)
# Derivative of: ../tradeblock-app/PROJECT_CONTEXT_TRADEBLOCK.md
#
# ─── WHAT THIS IS ──────────────────────────────────────────────────────────
#
# This is the CONSTITUTION for Smart Capture: ML-guided, multi-angle photo
# capture for Tradeblock listings. It is the stable foundation that anchors
# all build work in this repo. It updates rarely: only on vision shifts,
# tier graduation, or a change to a foundational decision.
#
# Parent constitution:
#   ../tradeblock-app/PROJECT_CONTEXT_TRADEBLOCK.md (Tradeblock itself).
#   Its personas, eight integrity constraints (IC#1–8), critical moments,
#   stakeholders, feedback chain and production posture all apply here.
#   This file does NOT restate them; it adds what is specific to capture.
#   On Tradeblock-wide questions the parent wins. On capture-specific
#   questions, this file wins.
#
# Draft status: sections 03–06 and 09 were drafted by Claude on 2026-12-04
#   from Beems's direction (derive from Tradeblock; purpose = the Tradeblock
#   listing flow; focus = real-device validation), the locked decisions in
#   docs/ideation/sneaker-angle-capture-system.md §6, and the prototype as
#   built. Beems has not yet reviewed them. Tracked as Soul Doc §04 Q1.
#
# Companion files (read together):
#   - SMARTCAPTURE_SOUL_DOCUMENT.md: current state, roadmap, open
#     questions, decision log. Updates every time work ships.
#   - .claude/agents/smartcapture-project-owner.md: behavioral protocol
#     for the Virtual Project Owner agent.
#   - SMARTCAPTURE_CHANGES.md: dated log of what changed and why.
#   - DOCMAP.md: task-to-doc routing index (step zero for every agent).
#
# ─── WHAT DOES NOT LIVE HERE ──────────────────────────────────────────────
#
# Current tier status, what's built vs. validated, open questions and
# operational decisions live in SMARTCAPTURE_SOUL_DOCUMENT.md. If a fact
# describes "where we are right now," it does not belong in this file.
#
# ───────────────────────────────────────────────────────────────────────────

---

## 00 — ORIENTATION

**Product name:** Smart Capture
**Product type:** Guided camera capture flow with on-device ML (web
prototype today; destined for the Tradeblock app)
**One-sentence mission:** Make it effortless for a trader to photograph a
pair from every angle a trade partner needs, so every listing looks
complete, consistent, and trustworthy.

**The problem in one sentence:** Closet and listing photos on Tradeblock
are only as good as each user's patience and phone skills. Missing angles
(sole, size tag, heel) and inconsistent framing make it harder for the
other side of a trade to judge condition and legitimacy, which slows
offers down.

**What this product is NOT:**
- Not an authentication service. It captures the angles that make
  judging authenticity and condition possible; it doesn't make the call.
- Not a photo editor or studio tool (no filters, backgrounds, retouching)
- Not a cloud vision pipeline. Inference runs on the device.
- Not a general-purpose SDK product, for now. The core/profile
  architecture is kept because it's cheap, but non-sneaker profiles are
  out of scope until Compounding (SC-D2).

**Owner / decision-maker:** Beems (inherits parent §07)
**Last updated:** 2026-12-04

> **Current tier, focus, and health:** see SMARTCAPTURE_SOUL_DOCUMENT.md
> Orientation Block.

---

## 00A — WHY SMART CAPTURE EXISTS

Tradeblock's critical moments (parent §05) both depend on a user being
willing to act on a pair they can only see in photos. Moment 1 (first
offer within 72 hours) needs the new user to trust what they're offering
for. Moment 2 (seeing real trade partners on a shoe) puts *people's pairs*
on screen, and those pairs are represented by their photos.

Photo quality is one of the few levers on that trust that we fully
control. Smart Capture turns "please upload good photos" into a guided
flow: the camera recognizes which angle it's looking at, tells the user
what to show next, and captures automatically when the angle is right.

---

## 01 — MACHINE-READABLE HEADER

```yaml
product_name:       "Smart Capture"
product_short:      "SMARTCAPTURE"
parent:             "../tradeblock-app/PROJECT_CONTEXT_TRADEBLOCK.md"
owner:              "Mbiyimoh Ghogomu (Beems)"
primary_users:      ["Collector", "Reseller"]   # parent personas, in the act of listing
repo:               "smart-image-capture (standalone; sibling of tradeblock-app in code-projects/)"
remote:             "github.com/tradeblock-beems/smart-image-capture"
stack:
  app:              "Next.js 14 (App Router) · React 18 · TypeScript · Tailwind · Framer Motion · react-webcam"
  ml_runtime:       "TensorFlow.js 4.22 (in-browser, WebGL backend)"
  model:            "MobileNetV3-Small transfer-learned, 8-class angle classifier, 224x224, ~4.4 MB TFJS export"
  training:         "Python · TensorFlow/Keras · tensorflowjs converter (scripts/training/)"
  data_source:      "Tradeblock production GraphQL + media.tradeblock.us (scripts/fetch_sneaker_training_data.py)"
  hosting:          "Railway (railway.toml)"
```

---

## 02 — THE USER

> Smart Capture inherits Tradeblock's two co-equal personas (parent §02).
> This section only adds how each one meets *capture*.

### The Collector, listing a pair
Adds pairs a few at a time and cares how the closet looks. Will tolerate
a guided flow if it feels quick and a little magical. Will abandon it
if it feels like a chore or like the app is second-guessing them.

### The Reseller, listing inventory
Adds many pairs, often in batches. Speed per pair matters more than
delight. A flow that's slower than "snap 3 photos and go" is a tax on
their volume. An auto-capture that saves taps is a win; one that hesitates
is a loss.

### The other side of the trade
Smart Capture's real beneficiary is the counterparty *viewing* the
photos. A complete, consistent angle set is what lets them judge
condition and decide to make an offer. Persona checks (parent IC#8) apply
to both the person capturing and the person viewing.

### Success testimonial (future)
> *"I added my pair in under a minute, it basically took the photos for
> me, and people stopped asking me for sole and tag pics."*

---

## 02A — WHO IS NOT THE USER

- **The professional photographer / studio seller.** They already have
  better tooling. Don't build lighting rigs, backgrounds, or RAW support.
- **Authentication services.** We capture the angles they'd want; we do
  not build verdicts, scores, or "legit check" claims.
- **Non-sneaker collectors** (figurines, watches). The architecture
  allows it; the product doesn't serve them yet (SC-D2).

---

## 03 — PRODUCT VISION

### The Experience Statement

A trader taps "add pair," and the camera opens with a faint outline of
the first angle. They turn the shoe; a ring fills as the app recognizes
the view, and the photo takes itself. A gentle haptic, a quick flash, and
the next outline appears. Seven angles later they review a clean,
consistent set, retake one if they want, and the pair is in their closet.
Nobody asks them for "sole pics" again.

When the model isn't sure, the user is never stuck. A manual capture
button is always one beat away, and if the model fails outright, the flow
quietly becomes a guided manual checklist.

### The Single Sentence a Happy User Says

> *"It basically took the photos for me."*

---

## 04 — INTEGRITY CONSTRAINTS

> Capture-specific constraints, on top of the parent's IC#1–8. The parent's
> IC#4 (actionable beats vanity) and IC#5 (honest beats optimistic) bite
> hardest here.

**SC1 — Guide, never gate.** Capture must never block a user from listing
a pair. Manual capture is always available within seconds. An ML failure
degrades the flow to manual-only; it never ends the session. (Ideation
§6: "Goal is to make capture easy, not gatekeep.")

**SC2 — Honest detection.** The model's confidence is shown and acted on
as it really is. Never ship a placeholder/fake model in a user-facing
path, never label a manually captured photo as model-verified, and never
quote accuracy, latency, or load-time numbers that weren't measured.
(Parent IC#5.)

**SC3 — On-device and private by default.** Frames are processed in the
browser/app. Nothing leaves the device until the user submits their
photos. Training data drawn from Tradeblock users' photos stays local and
is never committed (see R4).

**SC4 — Angles serve the trade.** The required angle set is defined by
what a counterparty needs to judge a pair (condition, sole wear, size,
authenticity cues), not by visual completeness for its own sake. Adding
an angle needs a "who uses this photo, and to decide what?" answer.
(Parent IC#4.)

> **Tripwire:** before scoping a capture change, name which of SC1–SC4
> (and which parent IC) it reinforces. If it weakens SC1 or SC2 for
> convenience, stop and escalate to Beems.

---

## 05 — THE CRITICAL MOMENTS

### Moment 1 — "It took the photo by itself"
**What happens.** The user points the camera at the requested angle and
the app recognizes it and captures within a few seconds, with no tap.
**Why it's critical.** This is the entire value over a plain camera. If
auto-capture doesn't land, Smart Capture is just a slower camera with
instructions.
**Failure state.** The confidence ring hovers short of the threshold, the
user reaches for the manual button on most angles, and the guided flow
starts to feel like friction.

### Moment 2 — Finishing the set
**What happens.** The user gets through all seven required angles in one
sitting and lands on a set they're happy with.
**Why it's critical.** A half-finished set is no better than today's
photos, and an abandoned flow is worse (no pair listed at all).
**Failure state.** Users stall on hard angles (today: the two side
views), retake repeatedly, or quit mid-sequence.

### The outcome these moments serve
The counterparty opens a pair and sees every angle they need, framed
consistently, and has what they need to make an offer (parent Moment 1
and Moment 2). We can't measure this in the web prototype; it becomes
measurable at the Complete tier.

---

## 06 — MATURITY TIERS

### Tier 1 — Core (🧁) — *A validated prototype*
**What it is.** The web prototype works on the phones traders actually
use, with measured (not assumed) accuracy, latency, and completion.
**A user can:** run the full 7-angle guided capture on iPhone Safari and
Android Chrome, with auto-capture, a manual fallback, review/retake, and
graceful manual-only mode.
**Acceptance criteria to graduate Core → Complete:**
- Every spec §11 criterion (`specs/smart-capture-sdk-web-prototype.md`)
  measured on real iPhone + Android devices, with results recorded
- Moment 1 lands on every required angle, or the angles where it doesn't
  are explicitly accepted by Beems with a plan
- Auto-capture false-positive rate measured and acceptable to Beems
- Integration path into the Tradeblock app decided (Soul §04)
- Beems sign-off

### Tier 2 — Complete (🎂) — *Capture inside Tradeblock*
**What it is.** Smart Capture runs in the Tradeblock app's add-pair /
listing flow, behind a flag, saving into Tradeblock's media pipeline.
**Graduation to Compounding needs:** real users completing capture in
the app, measured completion rate and time-per-pair, and evidence that
complete angle sets move parent metrics (offers on those pairs).

### Tier 3 — Compounding (🎊) — *Gets better with every pair*
**Direction, not a promise:** photos captured in-app (consented) become
training data, so the model improves itself; quality checks (blur,
lighting, framing); possibly new object profiles beyond sneakers.

Tier graduation requires explicit Beems sign-off (parent §11).

---

## 07 — STAKEHOLDERS / 08 — FEEDBACK CHAIN

Inherited unchanged from the parent (§07, §08). Beems decides every
product, technical, and scope question. No capture-specific stakeholders
exist yet.

---

## 09 — RISKS

```yaml
risks:
  - id: R1
    title: "Prototype gold-plating"
    description: "Polishing web-only UI that may not carry into the
                  Tradeblock app, before the integration path is decided."
    mitigation: "Carry-forward check in the project-owner protocol. Keep
                 prototype polish to what validation needs."
    trigger: "UI/animation work while the integration path is undecided."

  - id: R2
    title: "Train/serve mismatch"
    description: "The model is trained on finished photos uploaded to
                  Tradeblock but runs on live camera frames (motion blur,
                  partial views, hands, clutter). Offline 72% may not hold
                  on-device, in either direction."
    mitigation: "Measure on-device. Treat offline eval as a proxy only."
    trigger: "Any accuracy claim, threshold change, or model swap."

  - id: R3
    title: "Label noise in training data"
    description: "Side-angle labels come from Tradeblock's inner/outer
                  photo types, which may not map consistently to
                  side-left/side-right (see CLAUDE.md Known Gotchas)."
    mitigation: "Verify the mapping before retraining; consider redefining
                 the side classes."
    trigger: "Any work on side-angle accuracy or retraining."

  - id: R4
    title: "Production data and user photos"
    description: "The fetch script reads Tradeblock production GraphQL and
                  downloads real users' photos. Leaking them (commit,
                  public deploy, sharing) is a privacy breach."
    mitigation: "training-data/ is gitignored. Running the fetch script is
                 an interrupt-the-human action. Never bundle training
                 images into public/."
    trigger: "Running or changing the fetch script; anything touching
              training-data/."

  - id: R5
    title: "Silent wrong captures"
    description: "A low confidence threshold (0.55) can auto-capture the
                  wrong angle. A confidently wrong photo is worse than a
                  manual one, because nobody re-checks it."
    mitigation: "Measure false positives on-device (Core criterion);
                 review screen must make mismatches easy to spot."
    trigger: "Threshold or minFramesForCapture changes."

  - id: R6
    title: "Documentation rot"
    description: "The README already claims files, benchmarks and a
                  license that don't exist."
    mitigation: "DOCMAP + smartcapture-doc-keeper; SC2 honesty applies to
                 docs too."
    trigger: "Any doc claiming a number or a file path."
```

---

## 10 — FOUNDATIONAL DECISIONS

```yaml
foundational_decisions:
  - id: SC-D1
    decision: "On-device inference with TensorFlow.js; model bundled
               with the app."
    made_by: "Beems"
    date: "2025-12-22 (ideation §6, locked)"
    implications: "No server inference path. Model size and latency
                   budgets matter (spec §6)."
    amended: "2026-12-17 (Beems, Q2): the native app runs the same
              weights as TFLite on-device; TFJS stays for the web
              prototype. Still no server inference."

  - id: SC-D2
    decision: "Core engine + pluggable object profiles. Sneakers is the
               only profile."
    made_by: "Beems"
    date: "2025-12-22 (ideation §6, locked)"
    implications: "Keep sneaker-specific logic in src/profiles/, not
                   src/core/. Don't build other profiles before
                   Compounding."

  - id: SC-D3
    decision: "Guided sequential capture with a manual fallback."
    made_by: "Beems"
    date: "2025-12-22 (ideation §6, locked)"
    implications: "One target angle at a time. Fallback timing is a
                   profile setting (currently 5 s; see Soul §05)."

  - id: SC-D4
    decision: "Web prototype first, validated on mobile browsers, before
               any native investment."
    made_by: "Beems"
    date: "2025-12-22 (ideation §6, locked)"
    amended: "2026-12-17 (Beems, Q2): web phase closed on iPhone device
              runs; native port starts with a spike. Android browser and
              V3 measurements were not done first."

  - id: SC-D5
    decision: "7 required angles (top-down, sole, heel, toe, side-left,
               side-right, size-tag) + box optional."
    made_by: "Beems"
    date: "2025-12-22 (ideation §6, locked)"
    implications: "Subject to SC4. Changing the set means retraining."

  - id: SC-D6
    decision: "Smart Capture is a Tradeblock project. Its purpose is the
               Tradeblock add-pair / listing flow; it derives from the
               Tradeblock constitution."
    made_by: "Beems"
    date: "2026-12-04"
    implications: "Supersedes the ideation doc's framing of an
                   object-agnostic SDK as the end product. Parent
                   personas and IC#1–8 apply."
```

---

## 11 — CONVENTIONS

- **Inherited:** calibrated paranoia, documentation hygiene, persona
  coverage, tier graduation, never auto-close (parent §11).
- **Measure-before-claim.** Any number about accuracy, latency, FPS, load
  time or size names its source (device, build, date) or is labeled an
  estimate. (SC2.)
- **Model swap check.** Replacing `public/models/sneaker-angles/` needs
  per-class eval results (`models/evaluation_results.json`), the same
  label order, and the same input normalization. Record it in CHANGES.
- **Change logging.** Meaningful work gets a `SMARTCAPTURE_CHANGES.md`
  entry in the same change. Doc adds/moves/deletes update `DOCMAP.md` in
  the same change.

---

## 12 — DOMAIN LANGUAGE

| Term | Definition |
|---|---|
| **Angle** | One required view of the object (e.g. `sole`, `size-tag`). Defined per profile. |
| **Profile** | The config for one object type: angles, model, thresholds, guides (`src/profiles/`). |
| **Auto-capture** | A capture taken when the target angle stays at or above the threshold through a hold countdown (N frames to start, holdDuration seconds to complete). |
| **Hold ring** | The countdown ring shown while the user holds on target. It shows hold time, never model confidence (SC2). |
| **Capture frame** | The on-screen box; only what's inside it is classified and saved. |
| **Manual fallback** | The capture button that appears after `manualCaptureDelay` seconds. |
| **Manual-only mode** | Session state after repeated inference errors: ML is off and capture is manual. It's permanent for the session by design. |
| **Inner / outer** | Tradeblock's DB photo types for the two shoe sides (medial / lateral). Not the same as side-left / side-right. |

---

## 13 — CROSS-REFERENCES

- `../tradeblock-app/PROJECT_CONTEXT_TRADEBLOCK.md`: parent constitution
- `SMARTCAPTURE_SOUL_DOCUMENT.md`: living state, the only roadmap
- `.claude/agents/smartcapture-project-owner.md`: behavioral protocol
- `SMARTCAPTURE_CHANGES.md`: change history
- `DOCMAP.md`: where every doc lives

---

*Constitution v0.1 (draft): Smart Capture*
*Maintained by: Beems (with smartcapture-project-owner proposing updates)*
*Modeled on: PROJECT_CONTEXT_TRADEBLOCKGPT.md*
