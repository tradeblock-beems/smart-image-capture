# Tradeblock Integration Readiness: Work Map

**Status:** Planning doc, v0.2, 2026-12-04. Drafted by `smartcapture-project-owner`
at Beems's request; research folded in by `smartcapture-tech-expert` the same day.
Nothing in here is decided.
**Question it answers:** what has to happen before Beems can test Smart Capture
inside the real Tradeblock app experience (flagged, internal only)?

> **This is not a roadmap.** It lists work, options and dependencies.
> Order lives in `SMARTCAPTURE_SOUL_DOCUMENT.md` §02 (single-roadmap rule).
> The milestones and questions this doc suggests are *proposed* Soul edits
> and need Beems's approval before they go in.
>
> **Q2 (integration path) is Beems's decision.** §2 lays out the options and
> doesn't pick one. Technical choices that depended on the parallel research
> effort (camera frame access in Expo, on-device runtime, capture UX) were
> first marked **[research]**; see the update below for how they're resolved.
>
> **Update (2026-12-04, revised by `smartcapture-tech-expert`):** the research
> (`docs/research/capture-technical-research-2026-12.md`) is folded into this doc.
> **[research]** markers are now either resolved with a tag (**[S]** sourced, **[I]**
> inferred, **[U]** unverified) or turned into a numbered spike (**SP-n**, §3.11).
> Version facts were checked against npm on 2026-12-04 and will go stale; re-check
> them before acting. The Q-I IDs in §4 now map to Soul §04: Q-I1→Q8, Q-I2→Q9,
> Q-I3→Q10, Q-I4→Q11, Q-I5→Q12, Q-I6→Q13, Q-I7→Q14. Q-I8 wasn't carried into Soul;
> it routes to the parent.

> **Update (2026-12-17):** Q2 is decided: **option C, spike first.** What
> changed since this doc (sides, box, ML-2/ML-3, versions) and the kickoff plan
> are in `docs/handoff/tradeblock-native-port-kickoff.md` §5–§6. Read that first.

### How this was verified

- Tradeblock code was read **read-only**, from local git refs and without a
  fetch: `main-app` at `origin/dev` (`222bd5ce6`, 2026-12-03) and `main-backend`
  at `origin/master` (`4c7fe8c5`, 2026-12-04). The local `main-app` working
  tree is checked out on a stale `dev` (`54428aaf4`, 2026-09-04), so don't
  trust that tree for current code.
- Paths below are relative to `../tradeblock-app/main-app/` (prefixed
  `client/…`) or `../tradeblock-app/main-backend/` (prefixed `src/` or `prisma/`).
- **Verified** = read in code at those refs. **Inferred** = reasoned from code
  but not exercised. Nothing was run, no network calls were made to Tradeblock
  services, and no device testing happened.

---

## 1. How photos get into Tradeblock today

### 1.1 Entry points (verified)

The flow that matters for listing photos is **add to closet**. The "List for
sale?" toggle is hidden right now (see the comment in
`client/packages/app/shared/features/upsert-closet-item/utils/index.ts`), so
listing goes through the closet item.

- Route `APP_URL.product.addToCloset` = `/product/add-to-closet`
  (`client/packages/app/shared/constants/urls.ts`). It's reached from search
  results, the product page, the collectors-search catalog tab and the
  create-offer catalog tab (`useProductPageCommonHandlers.ts`,
  `SearchProductsList/utils.ts`, `useCollectorsSearchCatalogTab.ts`,
  `useCatalogTab.ts`).
- The **add-item sheet** renders the same layout
  (`client/packages/app/shared/features/add-item-sheet/components/AddToClosetSheetBody.tsx`
  → `AddToClosetLayout`).
- **Edit closet item** (`features/edit-closet-item/pages/EditClosetItemPage.tsx`),
  the **bulk-upload partial-edit modal** (`APP_URL.modals.closet.partialUpsert`,
  `AddToClosetImageStepModal.tsx`) and **admin** `EditInventoryModal.tsx` reuse
  the same container.
- All of them render `UpsertClosetContainer`
  (`client/packages/app/shared/features/upsert-closet-item/`). It has four steps:
  Basic Info → **Photos** → Finalize → Review (`upsert-closet-item/constants.ts`).

### 1.2 The Photos step (verified)

`UpsertClosetSectionImages.tsx` renders:

- an "Add photos" / "Retake photos" button that opens the camera with **no label**
  (free-form, up to 10 photos);
- a draggable list of chosen photos. **The first one is the cover photo.** Each
  photo has a `LabelPill` that opens `UpsertLabelDialog` to set or change its label;
- a grid of **placeholder tiles, one per label that's still missing**
  (`remainingLabels` in `useUpsertClosetLogic.ts`). Tapping a tile opens the
  camera with that `label`, limited to one photo;
- copy saying listings with complete photo sets are "3x as likely to trade".
  This is hardcoded and its source isn't visible in the code (see Q-I8);
- photos are marked required unless the condition is `new` (`isRequired`). I
  didn't verify whether submit actually enforces this.

### 1.3 Camera vs. picker (verified)

- **Native:** `onUploadImagePress` pushes the modal `APP_URL.modals.product.pickClosetImages`
  (`/product/pick-closet-images`) → `features/add-to-closet/dialogs/AddToClosetDialogImagePicker/native/AddToClosetDialogImagePicker.tsx`
  → `CameraScreenContainer` (`client/packages/app/shared/features/camera-screen/`).
- `CameraScreen.tsx` uses **expo-camera** `CameraView` + `takePictureAsync()`.
  It takes **still photos only**; there's no frame processing or live analysis.
  The permission flow uses `useCameraPermissions` and offers a Settings deep link
  on denial. expo-camera 17 has no frame-processor, analyzer or Skia hook at all,
  so this screen can't be extended into a live-analysis loop. Polling
  `takePictureAsync` isn't viable either [S: docs.expo.dev/versions/v54.0.0/sdk/camera].
  On iOS, expo-haptics does nothing while a camera session is active [S: Expo
  haptics docs].
- `CameraScreenFooter.tsx` also offers **library import** through `useImagePicker`
  → expo-image-picker `launchImageLibraryAsync`
  (`client/packages/app/shared/hooks/useImagePicker/useImagePicker.ts`).
  Single-pick uses `quality: 0.8`.
- After capture, a review step (`CameraScreenReview`) uploads all photos.
- **Web:** `CameraScreenContainer` is `() => null` on web (`camera-screen/index.web.tsx`).
  The web dialog (`AddToClosetDialogImagePicker/web/`) is a file picker only.
- **Unused prior design:** `camera-screen/constants.ts` defines a
  `ShoePhotoVariant` enum and `SHOE_PHOTO_CONFIG` (a guided step list with
  `innerSizeTag`, `outerSides`, `innerSides`, `insoleTop`, …). No file outside
  that one references them. It looks like an abandoned guided-capture attempt
  whose vocabulary doesn't match the live labels. Worth asking about (Q-I7).

### 1.4 Upload and storage (verified)

1. `useUploadFile` (`client/packages/app/shared/hooks/useUploadFile/index.ts`)
   calls the GraphQL mutation **`createPresignedUploadPost(filename)`**. The
   resolver is `src/graphql/resolvers/custom/files/createPresignedUploadPost/mutations.ts`.
   It returns a **GCS signed POST policy** (bucket `GCS_FILES_BUCKET`,
   `src/shared/files/client.ts`), valid 15 min, `image/*` only, ≤ 100 MB,
   with **`acl: public-read`**.
2. The client POSTs the file to GCS as multipart form data.
3. The client calls **`notifyUploadedFile(filename, path, shipmentId?, type?)`**
   (`src/graphql/resolvers/custom/files/notifyUploadedFile/mutations.ts`).
   This creates a `File` row with **`type` = the label** and the owner set to
   the user, and returns the file `id`.
4. On submit, `useAddToClosetMutation` runs the Hasura mutation
   `insert_inventory_items_one` with `pictures.data = [{id, order}]` and
   `on_conflict files_pkey → update inventory_item_id, order`. That links the
   uploaded file rows to the new inventory item. Edit uses `UPDATE_CLOSET_MUTATION`
   (`update_files_many`, soft-delete through `deleted_at`).
   See `client/packages/app/shared/gql/inventory/mutations.ts` and
   `shared/hooks/useAddToClosetMutation/`, `useUpdateClosetMutation/`.
5. A relabel after upload calls the Hasura mutation `update_files(_set: {type})`
   (`UPDATE_UPLOADED_FILE_MUTATION`, `shared/hooks/useUpdateFile/`).
6. Display: `getImageUrl(path)` = `https://media.tradeblock.us/{path}`
   (`client/packages/app/shared/utils/getImageSrc.ts`). The URL is hardcoded and
   doesn't vary by environment. I didn't verify which bucket staging writes to.
7. **Background removal does not touch closet photos.** `fileChanged` /
   `processFileBackground` only run when `productId` is set
   (`src/api/files/index.ts`, `src/shared/files/processBackground.ts`). Verified
   from the code and its comments.

### 1.5 How angle `type` is assigned and stored (verified)

- **Schema:** `prisma/schema.prisma` `model File` → table `files`.
  `type String? @db.VarChar(128)`, `order Int?`, `inventoryItemId`, `ownerId`,
  `path @unique`. **`type` is a free-form string with no enum and no server-side
  validation.** The vocabulary is defined only on the client.
- **Vocabulary:** `PRE_SHIPPING_PHOTO_SIDES_SHOE` in
  `client/packages/app/shared/hooks/usePreShipping/constants.ts`:
  `outer, inner, top, bottom, back, front, sizeLabel, boxFront, boxBack`
  (9 labels, in that order). `InventoryItemLabel` is an alias of it
  (`useImagePicker/types.ts`). Package labels `packedNotSealed` / `packedSealed`
  belong to the shipping flow.
- **Assignment:** set at upload time from the camera's `label` (placeholder-tile
  path) or left **unset** (free-form "Add photos" path). It can be changed later
  through the label dialog. Unlabeled photos are stored with `type = null`.
- **No provenance field:** nothing records whether a photo was labeled by a
  person, picked from the library, or (in future) auto-captured by a model.
- **The same vocabulary is used in the pre-shipping flow:**
  `features/offer/pages/OfferPreShippingPage/` uploads per-side photos with
  `shipmentId` + `type` through `pickSingle` (library). That's a possible second
  surface later. It's out of scope here.

### 1.6 Native app facts that constrain integration (verified)

From `client/apps/native-expo/package.json`, `app.config.ts`, `eas.json`,
`docs/release-process.md`:

- Expo ^54.0.13, RN 0.81.4, **New Architecture on** (`newArchEnabled: true`),
  expo-camera ~17.0.8, expo-image-picker ~17.0.8, expo-image-manipulator ~14.0.7,
  reanimated ~4.1.0, worklets 0.5.1, react-native-webview 13.15.0 (used today
  only for Stripe verification), expo-dev-client ~6.0.12, expo-updates ~29.0.18.
- **No on-device ML runtime is installed** (no TFJS, TFLite, ONNX, VisionCamera).
  The `app.config.ts` comment says expo-camera already pulls in ML Kit's
  `libtensorflowlite_jni` on Android, and that x86 ABIs were dropped for Play's
  16 KB page-size rule (roadmap A-21). **Any native ML library we add has to pass
  the same 16 KB alignment check.**
- **Facts that matter for a native ML port (read 2026-12-04, `origin/dev` 222bd5ce6):**
  - expo-haptics ~15.0.7 is already installed.
  - `react-native-worklets` is pinned at 0.5.1 under reanimated ~4.1.0. Reanimated 4.1.x
    supports worklets 0.5–0.8 on RN 0.81 [S], and at least one VisionCamera v5 plugin
    requires worklets ≥0.8 [S, third-party], so expect a bump that touches every
    Reanimated screen.
  - iOS uses `useFrameworks: 'static'`.
  - `metro.config.js` `assetExts` has no `tflite`.
  - The camera permission string is set in two places already (`infoPlist` and the
    expo-camera plugin). VisionCamera v5 has no config plugin, so keep one owner.
  - react-native-fast-tflite 3.0.1 bundles LiteRT 1.4.0's `libtensorflowlite_jni.so`.
    ML Kit (via expo-camera) ships a library with the same name, so expect a native
    library merge conflict or a version-mismatch risk on Android [I, from fast-tflite's
    build.gradle] (SP-2).
- `NSCameraUsageDescription` and Android `CAMERA` are already declared. Android
  must **not** declare `READ_MEDIA_IMAGES` (Play policy rejection, 2026-11-19).
- `runtimeVersion: { policy: 'appVersion' }` + EAS Update. **JS/asset-only
  changes can ship OTA to a channel. A new native module needs a new binary**
  (dev build, preview build, or store build).
- EAS profiles: `development` (dev client, internal distribution), `preview`
  (internal distribution, **staging backend** `staging.gql.api.tradeblock.us`),
  `production` (prod). Production OTA publishes need Beems's explicit OK and
  have documented footguns (release-process §OTA).

### 1.7 Feature flags (verified)

- The established pattern for an internal-only feature is **server-evaluated
  PostHog flag → GraphQL boolean**. Example: `src/shared/agent/flag.ts`
  (`tradeblockgpt-agent`, fail-closed, 60 s per-user cache) → `agentEnabled`
  query (`src/graphql/resolvers/custom/agent/queries.ts`) → client
  `useAgentEnabled` (`client/packages/app/features/agent/hooks/useAgentEnabled.ts`).
- Client-side `useFlag` (Flagsmith) is a **stub that returns `null`**
  (`client/packages/app/shared/hooks/useFlags/useFlags.ts`).
  `devFeatureFlag` (`shared/utils/getFeatureFlag.ts`) only works in non-production
  builds and has an empty flag map.

---

## 2. Integration options for in-context testing

Every option has to respect **SC1**: the existing camera and library import stay
reachable from the Smart Capture surface, and an ML failure drops to manual. That
includes **library import**, which the web prototype doesn't have today. Every
option also hits the data contract (§3 C-items) once it writes photos.

### Option A: WebView hosts the existing Next.js prototype
A new native screen (or a variant of `pick-closet-images`) opens a
`react-native-webview` pointed at the deployed prototype. Captures go back to RN
through `postMessage`, and RN uploads them with the existing `useUploadFile`, so
auth never enters the WebView.

- **Work:** deploy over HTTPS (V1); add a host/bridge mode to the prototype
  (skip landing/success, post captures out instead of using `localStorage`); a
  native WebView screen + bridge + flagged entry point in `main-app`; map angles
  → `type` (C1); hand photos to the upload path.
- **Lets us test:** Moment 1 and Moment 2 in the real add-to-closet flow, the
  data landing in a real closet item, and the end-to-end feel. It reuses the
  exact model and capture logic being validated.
- **Thrown away later:** the bridge and probably the WebView screen, if Q2 lands
  on native. The prototype itself is already sunk cost.
- **Risks:**
  - **Camera in the WebView is feasible [S].** react-native-webview 13.15.0 exposes
    `mediaCapturePermissionGrantType` (set it to avoid repeated iOS prompts) and
    `allowsInlineMediaPlayback` (default false, must be true). Android grants WebView
    camera only if the app already holds the OS CAMERA permission, so request it
    (existing `useCameraPermissions`) before mounting. getUserMedia needs HTTPS (P1).
  - **Captures are video frames** (1280×720 requested today), not full-resolution
    stills, and there's no native focus, lens or torch control. See C6.
  - **TFJS-WebGL in WKWebView** uses the same WebKit engine as Safari, so performance
    should be close to P5, but that's unmeasured [I] (SP-8).
  - **Haptics:** web has no `navigator.vibrate` on iOS [S]. An RN-side haptic triggered
    over the bridge may also be suppressed while the WebView holds the camera [U]. Use a
    visual success cue either way (ML-4).
  - **Payloads:** `postMessage` is string-only [S], so captures cross as base64 (~1.3×
    size) and must be written to a temp file for upload (U2).
  - **Numbers don't carry over:** latency, fps and false-positive figures measured here
    don't predict a native port (different runtime, resize path and camera) [I].
  - **Likely JS-only:** the needed WebView props exist in the installed 13.15.0, and
    CAMERA / `NSCameraUsageDescription` are already declared. That makes an OTA to the
    preview channel plausible [I, props verified in typings]; confirm in SP-8.
  - **Shelf life:** a 1–2 week demo vehicle for UX and model behavior, not a path to
    production [I, research §B6].

### Option B: Hosted route in Tradeblock's web app (`client/apps/web`)
Port the capture screen into Tradeblock's Next app (Next 14.2 **Pages Router**,
`client/apps/web/pages/`; the prototype is App Router) behind a flag, so the
web add-to-closet uses it. It could double as Option A's WebView target, served
from a Tradeblock domain with the user's session.

- **Work:** port `src/core/` + profile + screens into `packages/app` /
  `apps/web` and fit the main-app lint/style rules (`main-app/CLAUDE.md`); serve
  model files; add camera permission headers; use the web upload path (it
  already exists: `AddToClosetDialogImagePicker/web/`).
- **Lets us test:** in-context on mobile web, with real auth and real upload,
  no app build needed.
- **Thrown away later:** most of it if the native app is the real target. Web
  add-to-closet is file-picker only today, and it's unknown how much listing
  happens on web (Q-I3).
- **Risks:** it doesn't test the native app experience Beems asked about unless
  it's combined with A; porting effort into a strict lint/style codebase; R1.
  Same TFJS model and logic as the prototype, so it carries the same raw-softmax
  decision rule and percentage ring until ML-2/ML-3 land. iOS Safari has no vibration
  [S]. If B is used as A's WebView target "with the user's session", the native auth
  token must enter the WebView, which contradicts A's "auth never enters the WebView".
  Pick one model.

### Option C: Native React Native port (VisionCamera v5 + on-device TFLite)
A new `smart-capture` feature in `client/packages/app/shared/features/` takes
over `CameraScreen` for flagged users. It reads live frames and runs the
classifier on-device. expo-camera can't supply frames (§1.3), so the native path
means adding react-native-vision-camera v5.

- **Work:**
  - **Stack (provisional, research §B2):** VisionCamera 5.2.x plus
    `react-native-vision-camera-worklets`, `-resizer` (GPU YUV→RGB),
    `react-native-nitro-modules` ≥0.37.2 and `react-native-nitro-image`.
    react-native-fast-tflite 3.0.1 with the Core ML delegate (iOS) and android-gpu
    (Android; NNAPI is deprecated). Reanimated shared values drive the ring;
    expo-haptics; expo-image-manipulator before upload.
  - **Glue we write ourselves:** fast-tflite's VisionCamera v5 integration is private
    and its README is v4-era, so we write the `runSync`-inside-`onFrame` code [U] (SP-3).
    react-native-executorch's v5 pipeline is a reference pattern, not a dependency.
  - **Model:** convert Keras (`models/*.keras`) → `.tflite` fp16 and prove golden-image
    parity (ML-1).
  - **Logic:** reuse the TS capture reducer on the JS thread, fed probabilities at
    10–15 Hz, or move it into the worklet.
  - **Packaging:** port overlays; add `tflite` to `assetExts`; new native deps → new
    binary (B4); check Android native library collisions and 16 KB alignment (SP-2).
  - **Ruled out:** tfjs-react-native (expo-gl pin, install failures on current RN [S]).
    ONNX Runtime, ML Kit custom models and a custom Core ML module weren't researched;
    a custom module is the fallback if SP-3/SP-4 fail [U].
- **Lets us test:** the real long-term experience, with real on-device latency
  and battery.
- **Thrown away later:** little, if this is the Q2 answer. Most of the web UI
  gets rewritten rather than carried.
- **Risks:** the largest effort.
  - **Compatibility of VisionCamera 5.2.5 with Expo 54 / RN 0.81 is undocumented** [U];
    indirect evidence says it works but needs worklets ≥0.8 (§1.6). A worklets bump in
    main-app is a Tradeblock-wide change with regression surface.
  - **Unverified device behavior:** whether the Core ML delegate covers every op [U], and
    whether iOS haptics fire while the camera runs (VisionCamera 5.2.1's
    `allowHapticsAndSystemSoundsPlayback` is undocumented [U]).
  - **Thermal:** continuous inference heats the phone, so throttle to 10–15 Hz [S].
  - **Scope tension:** it's native investment before Core validation (**SC-D4**, "web
    first, validated before native investment"), and TFLite replaces TFJS (**SC-D1**
    would need amending; same weights, different runtime).
  - **Re-measure:** conversion and resize-path changes alter on-device behavior (SC2, R2).

### Option D: Guided sequence without the model (scaffold, no ML)
Reuse the existing `CameraScreen` with a fixed label sequence (one label per
step, manual shutter). In practice this chains today's placeholder-tile flow.

- **Work:** JS-only in `main-app` (a step sequencer around `CameraScreenContainer`,
  flagged); no model.
- **Lets us test:** Moment 2 (finishing the set), the data contract, upload,
  cover-photo order and reseller tolerance for a 7-step sequence, all in context
  and possibly via OTA. It **does not test Moment 1**, and the result must not be
  reported as Smart Capture accuracy (SC2). It also produces a **manual baseline**
  (time per angle, completion and abandonment with no ML), which is the control a
  later A/C test needs to show auto-capture is earning its keep (research §C3).
- **Thrown away later:** little. The sequencer and contract work carry into A
  or C.
- **Risks:** it can be mistaken for "Smart Capture tested" (SC2); it may make
  the ML look less necessary or more necessary than it is.

These options combine. For example, D now plus A or C later, or B as A's
WebView target.

**What each option can and can't measure:**

| | A WebView | B web route | C native | D no-ML |
|---|---|---|---|---|
| Live frames / model | TFJS in WebKit | TFJS in browser | TFLite + delegate | none |
| Photo quality | video frame | video frame | full-res still | full-res still |
| Haptic cue | unreliable [U] | none on iOS | needs SP-6 | n/a |
| Numbers predict native? | no | no | yes | n/a (manual baseline) |
| New binary? | likely not [I] | no | yes | no |
| Moment 1 / Moment 2 | yes* / yes | yes* / yes | yes / yes | no / yes |

*Moment 1 *feel* only. The decision logic and ring need ML-2/ML-3 first, and the
numbers don't carry over.

**Technical input to Q2 (`smartcapture-tech-expert`; Beems decides):**
- **D:** lowest technical risk; evidence is strong.
- **A:** well supported as a short demo; weak as evidence about a native product.
- **C:** best supported as the long-term architecture on package-level evidence, but
  whether it builds in this app is unproven until SP-1–SP-4 pass.
- **B:** adds little to the native-app question.

If the goal is a native in-context test, the evidence favors D now with a C spike in
parallel, and A only if a demo is needed before the spike resolves.

---

## 3. Work breakdown

Legend: **Repo** = SC (this repo) · APP (`main-app`) · BE (`main-backend`) ·
OPS (PostHog / EAS / Railway dashboards). **Prod** = touches Tradeblock
production or real users' data. Each one is an interrupt-the-human action
(calibrated paranoia), and needs Beems's greenlight for that specific change.
**Opt** = which options need it (All, or A/B/C/D).

IDs are labels, not sequence. Soul §02 decides order.

### 3.1 Prerequisites already in Soul §02 that still matter

| ID | Work | Repo | Prod | Opt | Why it matters for in-context testing |
|---|---|---|---|---|---|
| P1 | V1: build, lint, real model on desktop, HTTPS deploy | SC, OPS (Railway) | Railway deploy = interrupt | A, B, C | A needs the HTTPS URL; everyone needs proof the code still builds (last built 2025-12-22) |
| P2 | V2: one full iPhone + one Android session in mobile browsers | SC | No | A, B (C indirectly) | Separates "prototype is broken" from "integration is broken" before blame lands on the bridge |
| P3 | V2: confirm captures survive (localStorage quota, Soul §03 At Risk) | SC | No | A, B | Option A replaces localStorage with the bridge. Still, know the failure before changing the path |
| P4 | V3: auto-capture **false-positive rate** per angle | SC | No | A, B, C | A wrong auto-capture (R5) becomes stored `files.type`. Measure false positives with the decision logic that will actually run in context (ML-2), and include scripted wrong-angle and no-shoe sessions. A logic change means re-measuring. |
| P5 | V3: per-angle auto-capture success + latency on device | SC | No | A, B, C | A reference point, not a prediction. Browser numbers don't transfer to a native runtime (R2). For A/B they're the comparison baseline; for C, C needs its own numbers. |
| P6 | V4: side-angle decision (Q3/Q4) | SC | No | All that write `inner`/`outer` | See C2. The mapping problem becomes a data-quality problem once we write to Tradeblock |

V3's session-completion item (Moment 2) can arguably be measured *in context*
instead of in the browser. That's for Beems to decide (Q-I1).

### 3.2 Decisions (Beems)

| ID | Decision | Blocks |
|---|---|---|
| D1 | **Q2:** integration path (A / B / C / D or a combination) | All D-, S- and most B-items |
| D2 | **Q-I1:** is in-context testing part of Core validation, or the first Complete-tier step? | Where the milestone sits in §02; whether SC-D4 needs revisiting |
| D3 | **Q5 (sharpened):** angle ↔ type contract, cover photo, box handling | C1–C4 |
| D4 | **Q-I2:** test against staging or production? | Where test photos and closet items land |
| D5 | If C: accept the research's provisional stack (VisionCamera v5 + fast-tflite + Core ML / android-gpu delegates) subject to SP-1–SP-4, accept a worklets bump in main-app, and amend SC-D1 (TFJS → on-device TFLite; bundled) | S4, ML-1 for C |

### 3.3 Data contract (angle ↔ Tradeblock `files.type`)

| ID | Work | Repo | Prod | Opt |
|---|---|---|---|---|
| C1 | Write the mapping as a profile field (e.g. `tradeblockType` per angle), the inverse of the fetch script's `TYPE_TO_FOLDER`: `top-down→top`, `sole→bottom`, `heel→back`, `toe→front`, `size-tag→sizeLabel`, `side-left/right→?` (C2), `box→?` (C3). Keep it in `src/profiles/sneakers/`, not `src/core/` (SC-D2) | SC | No | All |
| C2 | **Resolve sides before writing them.** Tradeblock's `inner`/`outer` are medial/lateral. Our current side classes are neither medial/lateral nor facing direction: the fetch script trained `inner`→side-left and `outer`→side-right, while the profile's guide text asks for "toe pointing right" for side-left (`sneaker.profile.ts:61`). Those agree only for left shoes, and the offline confusion matrix shows side-right predicted as side-left 21/45 times (15 correct) [measured: `models/evaluation_results.json`]. Writing either class as `inner`/`outer` today would mislabel roughly half the rows and contaminate future training data (Compounding). Options (Q3; technical input only): **(a) runtime merge, no retrain:** treat the side step as satisfied by p(side-left) + p(side-right), capture "side" twice, and let the user (or a fixed instruction) assign `inner`/`outer` [I]; **(b) fixed shoe + facing direction:** relabel to toe-left/toe-right (observable in one frame), retrain with label-coupled flip, and tell the user to shoot one specific shoe; for a right shoe, toe-right = `outer` and toe-left = `inner` [I]; needs a relabel pass; **(c) redefine as medial/lateral:** only weakly observable in a single frame (logo and collar cues), so it's the most likely to cap accuracy [I]. Run the flip-consistency + contact-sheet audit (SP-10) before choosing | SC | No | All |
| C3 | Box: Tradeblock has `boxFront` + `boxBack`; we have one `box` class. Decide: map to `boxFront` only, capture two box shots, or leave it unlabeled | SC (+APP if UI changes) | No | All |
| C4 | Cover photo and order: Tradeblock treats `order 0` as cover; its tile order starts with `outer`. Our sequence starts with `top-down`. Decide the cover angle and write `order` accordingly | SC/APP | No | All |
| C5 | Provenance: decide whether to record auto vs. manual capture per photo (SC2: never present a manual photo as model-verified). Options: analytics event only (no schema change), or a new field / `type` suffix (needs a BE/schema decision; **don't** overload `type`, other code reads it) | SC, APP, maybe BE | Schema change = Prod | All |
| C6 | Format, per option: **A/B** capture video frames: 1280×720 requested today (`src/core/camera/CameraProvider.tsx`), JPEG 0.9, with orientation set by the stream. **C** (VisionCamera photo output, separate from the frame stream) and **D** (expo-camera stills) capture full-resolution photos. VisionCamera's `capturePhotoToFile` returns a path without `file://` [S]; EXIF and orientation handling are [U]. Decide the listing resolution floor. Use expo-image-manipulator to resize before upload in every option | SC/APP | No | All |

### 3.4 Capture surface (depends on D1)

| ID | Work | Repo | Prod | Opt |
|---|---|---|---|---|
| S1 | Host/embed mode in the prototype: no landing/success, accept a target-angle list + product context, emit captures (blob/base64 + angle + auto/manual) instead of writing to `localStorage` | SC | No | A, B |
| S2 | WebView screen + message bridge + camera permission props in `main-app`; register it as a modal/route the way `pick-closet-images` is registered (`provider/navigation/native/pagesMap.ts`, `staticRoutes.ts`, `constants/modalTemplates/`) | APP | No | A |
| S3 | Port the capture screen into `client/apps/web` / `packages/app` (Pages Router, main-app lint rules) | APP | No | B |
| S4 | RN feature on the Option C stack (§2). Acceptance: `dispose()` every Frame, resizer output and Photo in `finally`; YUV frames + `dropFramesWhileBusy`; inference throttled to 10–15 Hz; manual shutter, 5 s fallback and inference-error counter kept (SC1); one owner for camera permission strings; SP-1–SP-4 passed first | APP (+SC for ML-1) | No | C |
| S5 | Step sequencer around `CameraScreenContainer` using the label vocabulary | APP | No | D |
| S6 | SC1 escape hatches in context: manual shutter always reachable, **library import** kept, ML failure → manual-only, and a way back to today's free-form camera | SC/APP | No | All |
| S7 | Model delivery (Q12). **A/B:** the TFJS model is served by the web host; nothing to bundle. **C:** bundle the fp16 `.tflite`, likely about half of today's 4.5 MB fp32 TFJS [estimate, measure after export]. Model updates can ride EAS Update as an asset within the same `runtimeVersion` as long as input/output shape is unchanged; the update ships model, `labels.json` and profile `classIndex` atomically. **Later:** a versioned manifest + checksum + bundled fallback (research §A6) | SC/APP | No for bundling; hosting on Tradeblock infra = interrupt | A, B, C |
| S8 | Native compatibility spike SP-1–SP-7 (§3.11) in a throwaway build. Record results in CHANGES before any S4 work | APP (spike branch, Beems-approved) | No | C |

### 3.4b Recognition and capture decision (needed before any model-gated write)

| ID | Work | Repo | Prod | Opt |
|---|---|---|---|---|
| ML-1 | **Preprocessing spec + golden-image parity** (details below) | SC | No | A, B, C |
| ML-2 | **Minimum decision stack** (details below) | SC (+APP for C) | No | A, B, C |
| ML-3 | **Ring shows dwell progress, not confidence** (details below) | SC/APP | No | A, B, C |
| ML-4 | **Success cue that doesn't depend on haptics** (details below) | SC/APP | No | A, B, C |

**ML-1, preprocessing spec + golden-image parity.**
- Write down resize method, aspect handling, RGB order, `[0,1]` scale, dtype and label
  order.
- Today training LANCZOS-stretches listing photos to 224×224 (`scripts/training/preprocess.py`),
  while the web runtime canvas-stretches 16:9 video frames (`src/core/camera/frameUtils.ts`).
  The aspect distortion differs, and that's unmeasured (SP-9).
- For C, also export Keras → `.tflite` fp16 and run the constitution §11 swap check.
- The golden set must be non-user photos (Beems's own pairs), never `training-data/`
  (SC3).

**ML-2, minimum decision stack.** Today the rule is target-class softmax ≥ 0.55 for 3
frames. Because 0.55 > 0.5 the class is always top-1, so this already implies a ≥ 0.10
margin. Add:
- an explicit margin;
- a streak reset on a top-1 flip;
- a stability/blur gate;
- on native, a focus-settled gate.

Also fix capture timing. In `src/core/capture/useCaptureSession.ts` (lines 165–169) the
capture fires on the *next* processed frame, using pre-dispatch state, and grabs a fresh
screenshot, so the stored photo is never the frame that was classified [I, from reading
the code, not exercised]. Temperature scaling and per-class thresholds wait for
in-context data (later).

**ML-3, ring shows dwell progress, not confidence.** Remove the `%` text
(`src/core/ui/overlays/ConfidenceRing.tsx:102–104`, `showPercentage`) and the percent
ARIA labels (`ConfidenceRing.tsx:47`, `src/app/capture/page.tsx:208`). Announce state
instead ("Heel captured. Next: left side") (SC2, research §C2).

**ML-4, success cue that doesn't depend on haptics.** A reduced-motion-safe flash plus
a thumbnail. Haptics are an extra where they work: never on iOS web, and suppressed on
iOS native while the camera runs unless SP-6 passes.

**Later, not blocking in-context testing:**
- 2–3 s undo/retake chip with detection paused;
- hint vocabulary after stalls;
- temperature scaling + per-class thresholds at a target precision;
- background/open-set class;
- consented frame logging (SC3 review needed);
- OTA model manifest;
- int8;
- architecture changes (only after the P1 diagnosis).

### 3.5 Upload and storage

| ID | Work | Repo | Prod | Opt |
|---|---|---|---|---|
| U1 | Hand captures to the existing `useUploadFile` → `createPresignedUploadPost` → GCS → `notifyUploadedFile(type)` path, then into the Photos step state (`UPSERT_CLOSET_REDUCER_EVENTS.changeImages`). **No backend change is needed** for the basic path (verified: `type` is free-form) | APP | Writes `files` rows + public-read GCS objects in whichever env the build points at | All |
| U2 | Convert data URLs / bridge payloads into the `{uri, type, name}` file shape `transformFileToUpload` expects (write to a temp file first) | APP | No | A, B |
| U3 | Decide what an in-context test leaves behind: test closet items, public-read photos. Plan a cleanup (soft-delete through the existing edit flow) | APP/OPS | **Prod if D4 = production** | All |

### 3.6 Feature flag and gating

| ID | Work | Repo | Prod | Opt |
|---|---|---|---|---|
| F1 | PostHog flag (e.g. `smart-capture`) targeted to Beems / internal users only | OPS | **Creating a flag in the prod PostHog project = interrupt** | All |
| F2 | Server-side evaluation + `smartCaptureEnabled` GraphQL query, mirroring `src/shared/agent/flag.ts` (fail-closed) | BE | Backend deploy = Prod | All |
| F3 | Client hook + entry point on the Photos step (e.g. a "Guided capture" button alongside "Add photos"), off by default | APP | Ships in a build/OTA | All |
| F4 | Alternative for a dev-build-only test: a hardcoded dev flag (`devFeatureFlag`, non-prod only) and no BE work. It's cheaper but only works on dev/preview builds | APP | No | All |

### 3.7 Build and distribution

| ID | Work | Repo | Prod | Opt |
|---|---|---|---|---|
| B1 | Dev-client build on Beems's phone (`eas build --profile development`) for iteration | OPS/APP | No (internal distribution) | All |
| B2 | Preview build (`--profile preview`, staging backend, internal distribution) as the test vehicle | OPS/APP | Staging only | All |
| B3 | JS-only options (D, possibly A) can ride an OTA to the **preview** channel, following the release-process OTA recipe (env export + `--environment preview`). **Never production OTA without Beems**. A is likely JS-only (§2 Option A; confirm in SP-8) | OPS | Preview only | A?, D |
| B4 | Native-dependency options (C, maybe A) need a new binary. TestFlight / Play internal track go through the `/tb-release-eas` discipline and the Android 16 KB / restricted-permission checks. C also needs Beems's OK on the worklets bump and a Reanimated regression pass across main-app | OPS/APP | **Store submission = interrupt** | C, maybe A |

### 3.8 Measurement in context (SC2)

| ID | Work | Repo | Prod | Opt |
|---|---|---|---|---|
| M1 | Analytics events through the existing tracker (`useEventTracker` → PostHog). **Per angle:** capture method (auto / manual / manual-only mode), time-to-capture, frames-to-trigger, manual button shown vs pressed, retakes and **retake-after-auto** (the key false-positive proxy), skips. **Per session:** start/finish, completion, abandon step, permission denials, inference errors, device model, model version + runtime + decision-logic version, and measured inference p50/p95 and effective fps. **No images or frames in events** (SC3) | APP | Events go to the prod PostHog project = interrupt to define | A, B, C, D |
| M2 | A test protocol: N pairs, devices, lighting; record results in Soul §02 Validation results with device / build / date. Include a mid-range Android and an older iPhone, scripted wrong-angle and no-shoe sessions (false-positive check), and one 5-minute continuous session per device for thermal and fps drift | SC | No | All |
| M3 | Compare against the browser baseline (P4/P5) so the WebView / native delta is visible (R2) | SC | No | A, C |

### 3.9 Docs and parent sync

| ID | Work | Repo |
|---|---|---|
| X1 | Record Q2's answer as a Soul §05 decision and, if foundational, propose an SC-D (and an SC-D1/SC-D4 amendment if C) | SC |
| X2 | Propose the parent Soul edit once anything ships into `main-app` (Protocol 8; ties to Q6) | parent (propose only) |
| X3 | Update `CLAUDE.md` Known Gotchas with the contract (C1–C4) once decided | SC |

### 3.10 Dependencies at a glance

- **All writing options** need C1–C4 decided (D3) and P4 measured before any
  photo is written with a model-assigned `type`.
- **Any option writing a model-gated `type`** also needs ML-2 and a false-positive
  rate measured with that logic (P4).
- **A** needs P1 (HTTPS), S1, S2, U1–U2, ML-1–ML-4, F-items, B1/B2, and SP-8.
- **B** needs S1, S3, U1, F-items; no app build.
- **C** needs D5, S8 (SP-1–SP-7 passed), ML-1–ML-4, S4, a new binary (B4), and fresh
  on-device measurement.
- **D** needs S5, U1, F-items; it can skip P1–P5 because it uses no model, but it
  only tests Moment 2.

### 3.11 Spikes and verifications

IDs are labels, not sequence. Record each result (pass/fail, device, build, date) in
`SMARTCAPTURE_CHANGES.md`; Soul §02 decides when they run.

- **SP-1: Build compatibility (C).** In a scratch Expo 54 / RN 0.81.4 app that mirrors
  main-app's reanimated ~4.1, worklets, New Arch and `useFrameworks: 'static'` (or a
  Beems-approved main-app spike branch), add vision-camera 5.2.5, -worklets, -resizer,
  nitro-modules 0.37.2, nitro-image and fast-tflite 3.0.1.
  - **Pass:** iOS and Android dev builds succeed and launch; existing Reanimated
    animations still work; record the lowest worklets version that works (0.5.1 or
    ≥0.8) and that reanimated 4.1.x accepts it.
  - **Fail:** a build break that needs RN/Expo ≥0.83/55.
- **SP-2: Android native libraries (C).**
  - **Pass:** no duplicate `libtensorflowlite_jni.so` merge failure, or a resolved pick
    that leaves both expo-camera barcode scanning and fast-tflite working at runtime;
    all arm64 `.so` files pass 16 KB alignment (`zipalign -c -P 16` or
    `check_elf_alignment.sh`); the merged manifest has no READ_MEDIA_*
    (`aapt dump permissions`); minSdk is satisfied.
  - **Fail:** any one of these.
- **SP-3: Inference inside v5 `onFrame` (C).** fast-tflite `runSync` on resizer output
  (224 RGB float32 `[0,1]`) at a 10–15 Hz throttle.
  - **Pass:** 10 minutes with no buffer-pool stall, crash or steady memory growth;
    resize + inference p95 ≤ 50 ms on a mid-range Android (proposed budget, set by the
    15 Hz ceiling).
  - **Fail:** stalls, or a budget miss on both delegates.
- **SP-4: Delegate coverage (C).**
  - **Pass:** the Core ML delegate (iOS) and android-gpu (Android) run the model, and
    outputs match the CPU run (same top-1, max abs prob diff ≤ 0.02). Partial
    delegation is acceptable only if SP-3's budget still holds.
  - **Fail:** wrong outputs, or the budget is only met on CPU fallback with thermal
    problems (SP-7).
- **SP-5: Golden-image parity (ML-1).** 30–50 non-user images (Beems's own pairs, never
  `training-data/`) through Keras, TFJS in the browser, TFLite in the Python
  interpreter, and on-device.
  - **Pass:** identical top-1 on every image; max abs prob diff ≤ 0.02 for fp16
    (≤ 1e-3 for fp32 TFJS); label order identical to `labels.json` and profile
    `classIndex`.
- **SP-6: iOS haptics with the camera running.** On an iPhone, fire expo-haptics during
  an active VisionCamera session with `allowHapticsAndSystemSoundsPlayback` on. Repeat
  inside the WebView for A.
  - **Pass:** felt reliably.
  - **Fail:** treat haptics as absent on iOS and ship a visual-only cue (ML-4).
- **SP-7: Thermal and fps.** A 5-minute continuous session on a mid-range Android and an
  older iPhone.
  - **Pass:** effective inference stays ≥ 10 Hz; no thermal throttling of the camera;
    iOS `thermalState` ≤ fair at 5 minutes.
  - **Fail:** sustained throttling. Lower the Hz or gate inference.
- **SP-8: WebView camera (A).** Use the deployed HTTPS prototype in
  react-native-webview 13.15.0 with `mediaCapturePermissionGrantType` and
  `allowsInlineMediaPlayback`, and request Android CAMERA before mounting.
  - **Pass:** at most one permission prompt per platform; the TFJS WebGL backend
    initializes (not CPU); a full 7-angle session delivers captures to RN through
    `postMessage` and they're written to temp files; fps is recorded next to Safari's;
    it works without a new binary (OTA-able).
  - **Fail:** any blocker that needs native changes.
- **SP-9: Aspect handling (ML-1).** On recorded clips of Beems's own pairs, compare
  stretch vs center-crop to 224.
  - **Pass:** pick the variant with higher in-context top-1 accuracy, then pin it in
    the profile and in every runtime.
- **SP-10: Side-label audit (P1 diagnosis, local data only, no fetch).** Build a
  contact sheet of side-left/side-right samples and run a flip-consistency check with
  the current model.
  - **Confirms the mirror hypothesis (R3)** if about half of each class shows toe-left
    and half toe-right, and flipping doesn't invert predictions. Otherwise run the
    frozen-embedding probe next.
  - **Outcome:** feeds Q3.

---

## 4. Open questions raised or sharpened here

Proposed for Soul §04 (see the project-owner report for the exact wording).

- **Q-I1** Is "test inside the Tradeblock app" part of Core validation (in which
  case it may revisit SC-D4) or the first Complete-tier milestone?
- **Q-I2** Staging or production for in-context tests? The preview build →
  staging is the default safe path, but staging lacks real catalog behavior and
  might not reflect real closet data.
- **Q-I3** Native only, or web add-to-closet too? Is the web listing share known
  (a parent data question for `tradeblock-database-master`)?
- **Q-I4** Provenance: do we record auto vs. manual per photo, and where
  (analytics only vs. a schema field)?
- **Q-I5 → Soul Q12:** technical input in S7. For an in-context test: A/B serve the
  model from the web host; C bundles a fp16 `.tflite` (estimated ≈2 MB, unmeasured).
  Only the binary-size budget is still open.
- **Q-I6** Which surface first: add to closet only, or the pre-shipping photo
  flow too (same vocabulary, verification-critical)?
- **Q-I7** What was the unused `ShoePhotoVariant` / `SHOE_PHOTO_CONFIG`
  guided-step design in `camera-screen/constants.ts`, and does any prior
  decision or learning come with it?
- **Q-I8** The "complete photo sets are 3x as likely to trade" copy in
  `UpsertClosetSectionImages.tsx` has no visible source. If it's measured, it's
  the baseline Complete-tier metric. If not, it's a parent IC#5 issue. Route to
  `tradeblock-project-owner`.
- **Q5 sharpened:** the 9-label vocabulary is verified (`outer, inner, top,
  bottom, back, front, sizeLabel, boxFront, boxBack`). What's open is sides
  (C2), box (C3), cover photo (C4), and what happens to existing free-form
  unlabeled photos.
- **Q2 sharpened:** options A–D, with the capability table and technical input in §2.
  C's unknowns are now spikes SP-1–SP-7.
