# Auto-enhance for sneaker listing photos (lighting and white balance)

Status: research, point-in-time (2026-12-07). Nothing here is implemented or measured by us. Every number below is a published figure with its source, not a Smart Capture benchmark (SC2). Items marked UNVERIFIED were not confirmed in sources.

Constraints applied: SC1 (optional, never gates capture or listing), SC2 (honest claims, honest presentation of edited photos), SC3 (on-device preferred; any cloud API is flagged as fallback). Parent Tradeblock concern: colorway and condition must stay truthful in trade listings.


> **Superseded in part by product decisions (Beems, 2026-12-07):**
> - Touch-up is offered once after capture, demonstrated with an animated before/after, **on by default** and applied to all photos, with a per-photo toggle on review.
> - Listings carry no "enhanced" badge for now (Soul Q15).
> - The white-balance estimate uses a 0.35 saturation cutoff on low-saturation pixels. A two-pass variant re-grayed a frame-filling gum sole.
> - Build spec: `specs/feat-touch-up.md`.

## 1. Recommendation (two steps)

**Step 1, now: a classic, deterministic, on-device baseline in the web prototype.** Implement a small TypeScript pixel pipeline (canvas `ImageData`, ~950x950 so CPU is fine; no new dependency required):
1. Illuminant estimate with **Shades-of-Gray (Minkowski p about 6)** or gray-world on a trimmed/clipped pixel set (ignore near-black and near-clipped pixels), then per-channel von Kries gain.
2. **Strength-limited correction**: cap per-channel gains (for example never move more than a fixed amount) and blend with the original. A cap is the main guard against the known failure of gray-world-style methods when a scene is dominated by one color (a bright red sneaker on a plain background is exactly that case). Cap values are a design choice to tune on real photos, not a sourced number.
3. **Auto-levels** (percentile black/white point on luminance, not per channel, to avoid color shifts) plus mild gamma toward a target mean.
4. Optional later: gentle shadow lift. Skip CLAHE in v1 (see table: it amplifies texture, creasing and scuffs, which can misrepresent condition).

Why: fixes the stated main problem (yellow tungsten cast), costs no model download, cannot hallucinate details, and is explainable. Shades-of-Gray was reported to perform comparably to more elaborate algorithms in its original paper.

**Step 2, only if Step 1 proves inadequate on a real review set: an optional learned model**, in this order of preference:
- A learned **color-constancy** model (FC4/FFCC family) for the illuminant estimate only, still applied as a plain per-channel gain (keeps the "just a lighting correction" property). Needs a license and export check; no ready web/mobile package found.
- A **low-light/exposure** model (Zero-DCE++) only for under-exposed photos. It does not fix white balance and its official weights are non-commercial (see table). Treat as a research spike, not a plan.

Do not use generative or "enhance/upscale" cloud services: they can alter material, stitching, wear and color, which breaks trade honesty. If a cloud API is ever considered, it is a fallback that breaks SC3 and needs explicit owner approval.

For the later Expo app: iOS can use Core Image auto-adjustment; Android has no equivalent found, so port the same Step 1 math as a Skia shader/color matrix to get identical behavior on both (see section 4).

## 2. Comparison table

Speed column: published figures only, with where from. "Phone speed" is mostly unpublished for these; we have none of our own.

| Option | Fixes | Color-truth risk | Size / deps | Phone speed (published) | License | Maintenance | Integration effort |
|---|---|---|---|---|---|---|---|
| Gray-world / Shades-of-Gray / white-patch WB (own TS code) | White balance | Medium: assumes scene averages to gray; error grows as the assumption fails ([Finlayson and Trezzi](https://ueaeprints.uea.ac.uk/23682)). A strongly colored shoe can be "corrected" toward gray. Mitigate with trimming, gain caps, blending | A few dozen lines, 0 deps | No published phone numbers; per-pixel loop on ~0.9 MP image. Not measured by us | Ours | n/a | Low (days) |
| Auto-levels / histogram stretch / gamma (own code) | Exposure, contrast | Low if applied on luminance with clipping limits; per-channel stretching shifts color (avoid) | 0 deps | Not measured | Ours | n/a | Low |
| CLAHE | Local contrast, shadows | Medium-high for condition: amplifies texture, creases, scuffs, noise. Not a color fix | OpenCV.js has CLAHE; default wasm reported ~6 MB, trimmed builds still ~2 MB in one report ([OpenCV forum thread](https://answers.opencv.org/questions/229032/revisions)); custom-build size for CLAHE alone UNVERIFIED | Not found | OpenCV (see its repo; Apache-2.0 in 4.5+, UNVERIFIED here) | Active ([OpenCV.js docs](https://docs.opencv.org/4.x/d4/da1/tutorial_js_setup.html)) | Medium; heavy for one filter. Could hand-write a simple version instead |
| Retinex variants (SSR/MSR) | Illumination, shadows, some cast | High: tends to flatten and shift colors; needs color-restoration step. Not recommended for honest listings | Own code or OpenCV contrib | Not found | n/a | n/a | Medium |
| glfx.js | Brightness/contrast, curves, WebGL filters | Low (generic filters, no auto WB) | Small | Not found | MIT per [npm](https://npmjs.com/package/glfx) | Unclear; repo shows ~40 commits, no releases ([dkozma fork](https://github.com/dkozma/glfx.js)); treat as dormant, UNVERIFIED | Low, but you still write the auto logic |
| pixi-filters (AdjustmentFilter) | Gamma, contrast, brightness, per-channel gain | Low (manual primitives) | Requires PixiJS runtime | Not found | MIT ([socket.dev](https://socket.dev/npm/package/pixi-filters)) | Mixed signals; check releases ([releases](https://www.github.com/pixijs/filters/releases)) | Medium; adds a renderer for no gain over canvas |
| OpenCV.js (xphoto has gray-world/learning WB in C++; JS exposure UNVERIFIED) | WB, CLAHE, etc. | Same as algorithm used | See CLAHE row | Not found | see above | Active | Medium-high |
| Zero-DCE++ (learned curve estimation) | Low-light exposure only; not white balance | Medium: curve-based so mostly preserves hue, but trained for dark scenes and can boost saturation/noise; needs on-set validation | ~10K params, 0.115 GFLOPs for 1200x900x3 ([paper](https://arxiv.org/pdf/2103.00860)) | Authors report 0.09 s on a desktop Intel i9-10920X CPU for 1200x900 ([project page](https://li-chongyi.github.io/Proj_Zero-DCE++.html)); no phone figure found | Official code: CC BY-NC 4.0 / non-commercial ([Zero-DCE repo](https://github.com/Li-Chongyi/Zero-DCE)). Third-party TFLite/ONNX ports claim Apache/MIT ([HF port](https://huggingface.co/mlboydaisuke/zero-dce-litert)); that conflicts with upstream, so do not rely on it without legal review | Research code, ports are community | Medium-high (convert to TF.js/ONNX/TFLite, validate) |
| Zero-DCE (original) | Same | Same | 79K params, ~85 GFLOPs same size ([paper](https://arxiv.org/pdf/2103.00860)) | Same source: ~10 s CPU on that desktop | Non-commercial | Same | Not advised vs ++ |
| FC4 / FFCC (learned color constancy) | White balance (illuminant estimate) | Lower than gray-world on hard scenes, but trained on camera datasets; still an estimate | FFCC is a Matlab toolbox ([google/ffcc](https://github.com/google/ffcc)); FC4 community repo ([chang810249/fc4](https://github.com/chang810249/fc4)). Model sizes and licenses UNVERIFIED | Not found | UNVERIFIED | Research code | High: no ready JS/TFLite package found; would need port plus training-domain check |
| CURL / DeepLPF (learned retouching) | Global tone/color retouching (photographer-style) | High: trained to a retouching style (MIT-Adobe FiveK), can stylize colors; not "truthful by construction" | CURL TED+CURL ~1.4M params ([arXiv](https://arxiv.org/abs/1911.13175)); DeepLPF ~0.8M-1.8M weights depending on variant ([CVPR paper](https://openaccess.thecvf.com/content_CVPR_2020/papers/Moran_DeepLPF_Deep_Local_Parametric_Filters_for_Image_Enhancement_CVPR_2020_paper.pdf), counts via secondary slides) | Not found | UNVERIFIED (check [CURL repo](https://www.github.com/sjmoran/CURL)) | Research code | High; not recommended |
| Core Image auto-adjust (iOS, later) | Exposure, contrast, saturation, tone, red-eye, face-balance (per Apple guide; check current docs) | Medium: Apple's own heuristic, not documented to be color-faithful. Apple developer forum asks how to match the Photos app Auto; the Photos Auto is not publicly exposed (UNVERIFIED, forum page returned 429) | 0 (system) | System-provided; Apple publishes no figures I found | System API | Apple-maintained | Low on iOS via native module, but iOS-only |
| Android equivalent | None found as a system API | n/a | CyberAgent GPUImage is Apache-2.0 ([GPUImage port](https://github.com/ShareChat/android-gpuimage)); no auto-enhance | n/a | Apache-2.0 | Status UNVERIFIED | Port own shader instead |
| React Native Skia (ColorMatrix / runtime shader) | Executes our own math on GPU | Same as the algorithm in it | Library already common in RN | Not found | MIT (UNVERIFIED here) | Shopify, active (UNVERIFIED date) | Medium: ColorMatrix docs ([Skia color filters](https://shopify.github.io/react-native-skia/docs/color-filters)); custom RuntimeEffect docs not verified |

## 3. Web prototype integration sketch

Where: the review screen, `src/app/review/` (check current component names before coding). Store originals untouched.

- Add a pure module `src/core/enhance/autoEnhance.ts`: `analyze(imageData) -> {gains:[r,g,b], levels:{black,white}, gamma}` and `apply(imageData, params, strength) -> imageData`. Keep params separate from pixels so the same params can be replayed in a Skia shader later and so a strength slider is cheap.
- Per photo UI on review: an "Enhance" toggle plus a before/after control (press-and-hold to see original, or a split slider). Default **off**. Never run on capture, never batch-apply without a visible per-photo result. A "Reset" always restores the original.
- Data: keep the original data URL as the source of truth; store the enhanced version as a separate field (for example `enhancedDataUrl` and `enhance: {version, params, strength}`) in `src/lib/storage.ts`. Beware localStorage quota (Soul Doc already flags swallowed quota errors); storing only params and re-rendering on demand avoids doubling size, at the cost of recomputation at export/upload.
- Run in a Web Worker or `requestIdleCallback` chunking with `OffscreenCanvas` where available so the review UI never blocks. Speed is unmeasured; measure on the target devices before stating any latency.
- Disclosure: label enhanced photos "Enhanced (lighting adjusted)" in the UI and carry an `enhanced: true` flag with params through test-run export (`src/lib/testRun.ts`) and, later, upload metadata so Tradeblock can show a badge and keep the original retrievable. Whether Tradeblock listings display the disclosure is a product decision (open question 1).
- Do not feed enhanced pixels to the angle classifier; classification and capture stay on raw frames (preserves the `[0,1]` normalization contract and existing accuracy evidence).
- Optional Step 2 spike: TF.js is already loaded, so a TF.js Zero-DCE++ spike would reuse the runtime, but the license (above) blocks productizing official weights.

## 4. Later: Expo / React Native

- Keep the algorithm parametric (gains, levels, gamma). Express as a 4x5 color matrix plus a small shader for gamma, run via Skia, giving identical results on iOS and Android and no per-platform auto heuristics.
- iOS Core Image `autoAdjustmentFilters(options:)` ([Apple docs](https://developer.apple.com/documentation/coreimage/autoadjustment-keys.md); [archived guide](https://developer.apple.com/library/archive/documentation/GraphicsImaging/Conceptual/CoreImaging/ci_autoadjustment/ci_autoadjustmentSAVE.html)) is a cheap iOS-only comparison point. Its output differs from our Android/web output, so users would see inconsistent edits across platforms. Prefer one shared pipeline.
- Learned models on device would go through TFLite/ONNX; see `docs/research/capture-technical-research-2026-12.md` section B for runtime caveats.

## 5. Risks

1. **Colorway drift** (key). Wrong illuminant estimate on a dominant-color shoe shifts true color (for example a red shoe made grayer, a yellow one made bluer). Mitigations: gain caps, blending, preview with before/after, strength slider, validate on a labeled set of real Tradeblock-style photos (using only data Beems permits; do not touch `training-data/` or copy user images into the repo).
2. **Condition misrepresentation.** Over-sharpening/CLAHE/shadow lift can hide or exaggerate creases, scuffs, stains. Avoid local-contrast and sharpening in v1.
3. **Clipping/posterization** on already-JPEG data (8-bit, ~950 px crop). Cap gains, avoid steep curves.
4. **Honesty/trust (SC2).** Never default-on, never claim "true color" or any accuracy. Disclose "enhanced"; retain original.
5. **Licensing.** Official Zero-DCE/++ is non-commercial; other research models unverified. Tradeblock is a commercial product.
6. **Cross-platform inconsistency** if native auto filters are used.
7. **Storage/perf.** Doubling images in localStorage; main-thread blocking.
8. **Wrong assumption about "Photos Auto".** Apple's Photos magic wand algorithm is not public; we cannot replicate it, only approximate the effect.

## 6. Open questions

1. Should Tradeblock listings show an "enhanced" badge, and must the original stay viewable to buyers? (Product/trust decision for Beems; touches parent integrity constraints.)
2. Is there a labeled set of "bad lighting" photos we may use for evaluation, and who approves it (SC3, R4)? Define pass criteria such as color difference on the shoe region before/after, ideally agreed before building.
3. Apply to the whole frame or only to a shoe mask? A mask lowers background-dominated errors but needs segmentation (extra model). Not researched.
4. Does the app need a "scene is too dark/yellow, retake?" hint (guide, not gate) alongside enhance? Related to the blur/exposure gates in the capture research doc.
5. Verify before any Step 2: FC4/FFCC model sizes and licenses; Zero-DCE++ license path (ask authors or train our own on permitted data); any phone latency (must measure ourselves, device/build/date per SC2).
6. Confirm OpenCV.js license/size if a CLAHE option is wanted; confirm Skia version and RuntimeEffect support in the target Expo SDK.
7. Confirm Core Image behavior on a sample of our photos if iOS-native is ever considered.

## 7. Sources

- Zero-DCE++ paper (params, FLOPs): https://arxiv.org/pdf/2103.00860
- Zero-DCE++ project page (CPU timing): https://li-chongyi.github.io/Proj_Zero-DCE++.html
- Zero-DCE official repo (license): https://github.com/Li-Chongyi/Zero-DCE
- Zero-DCE LiteRT port (claimed Apache-2.0): https://huggingface.co/mlboydaisuke/zero-dce-litert
- Shades of Gray (Finlayson and Trezzi): https://ueaeprints.uea.ac.uk/23682
- FFCC: https://github.com/google/ffcc and https://arxiv.org/pdf/1611.07596
- FC4 community repo: https://github.com/chang810249/fc4
- CURL: https://arxiv.org/abs/1911.13175 and https://www.github.com/sjmoran/CURL
- DeepLPF: https://openaccess.thecvf.com/content_CVPR_2020/papers/Moran_DeepLPF_Deep_Local_Parametric_Filters_for_Image_Enhancement_CVPR_2020_paper.pdf
- glfx.js: https://github.com/dkozma/glfx.js and https://npmjs.com/package/glfx
- pixi-filters: https://socket.dev/npm/package/pixi-filters and https://www.github.com/pixijs/filters/releases
- OpenCV.js setup and size thread: https://docs.opencv.org/4.x/d4/da1/tutorial_js_setup.html and https://answers.opencv.org/questions/229032/revisions
- Core Image auto-adjust: https://developer.apple.com/documentation/coreimage/autoadjustment-keys.md and https://developer.apple.com/library/archive/documentation/GraphicsImaging/Conceptual/CoreImaging/ci_autoadjustment/ci_autoadjustmentSAVE.html
- Apple forum (Photos Auto question; not fetched, 429): https://developer.apple.com/forums/thread/765987
- React Native Skia color filters: https://shopify.github.io/react-native-skia/docs/color-filters
- Android GPUImage port: https://github.com/ShareChat/android-gpuimage
