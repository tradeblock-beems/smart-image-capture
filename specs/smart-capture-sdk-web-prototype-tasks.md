# Smart Capture SDK - Task Decomposition

**Spec:** `specs/smart-capture-sdk-web-prototype.md`
**Generated:** 2024-12-22
**Status:** Ready for Execution

---

## Phase 1: Foundation (Core + Placeholder Model)

### 1.1 Project Setup
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P1-01 | Initialize Next.js 14 project with App Router, Tailwind CSS, TypeScript | HIGH | LOW | None |
| P1-02 | Configure project structure (`src/core/`, `src/profiles/`, `src/app/`) | HIGH | LOW | P1-01 |
| P1-03 | Install dependencies (framer-motion, react-webcam, @tensorflow/tfjs) | HIGH | LOW | P1-01 |
| P1-04 | Configure Tailwind with custom theme tokens (colors, typography) | MEDIUM | LOW | P1-01 |
| P1-05 | Set up Railway deployment configuration (railway.toml) | MEDIUM | LOW | P1-01 |

### 1.2 Core Types & Interfaces
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P1-06 | Create `profiles/types.ts` with ObjectProfile, AngleDefinition, ModelConfig interfaces | HIGH | LOW | P1-02 |
| P1-07 | Create `core/capture/types.ts` with CaptureState, CaptureSessionState interfaces | HIGH | LOW | P1-02 |
| P1-08 | Create `core/ml/types.ts` with InferenceResult, ClassPrediction interfaces | HIGH | LOW | P1-02 |
| P1-09 | Create `core/ui/theme/types.ts` with CaptureTheme interface | MEDIUM | LOW | P1-02 |

### 1.3 Sneaker Profile
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P1-10 | Create sneaker profile configuration (`profiles/sneakers/sneaker.profile.ts`) | HIGH | MEDIUM | P1-06 |
| P1-11 | Create 8 silhouette SVGs (simple outlines): top-down, sole, heel, toe, side-left, side-right, size-tag, box | HIGH | MEDIUM | P1-02 |
| P1-12 | Export profile via `profiles/sneakers/index.ts` | LOW | LOW | P1-10 |

### 1.4 Camera Module
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P1-13 | Implement `core/camera/CameraProvider.tsx` wrapping react-webcam | HIGH | MEDIUM | P1-03 |
| P1-14 | Implement `core/camera/useCamera.ts` hook for camera access and frame capture | HIGH | MEDIUM | P1-13 |
| P1-15 | Implement `core/camera/frameUtils.ts` for image data extraction | MEDIUM | LOW | P1-03 |

### 1.5 ML Module (Placeholder)
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P1-16 | Implement `core/ml/adapters/TFJSAdapter.ts` with placeholder model | HIGH | MEDIUM | P1-08 |
| P1-17 | Implement `core/ml/useInference.ts` hook for prediction interface | HIGH | MEDIUM | P1-16 |
| P1-18 | Implement `core/ml/ModelRegistry.ts` for lazy model loading | MEDIUM | LOW | P1-16 |

### 1.6 Capture Session Logic
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P1-19 | Implement `core/capture/CaptureSession.ts` state machine | HIGH | HIGH | P1-07, P1-17 |
| P1-20 | Implement `core/capture/useCaptureSession.ts` hook orchestrating capture flow | HIGH | HIGH | P1-19 |
| P1-21 | Implement manual capture fallback timer (7 seconds) | MEDIUM | LOW | P1-20 |

### 1.7 UI Components
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P1-22 | Implement `core/ui/overlays/ConfidenceRing.tsx` with color gradient animation | HIGH | MEDIUM | P1-03 |
| P1-23 | Implement `core/ui/overlays/GuideOverlay.tsx` for silhouette display | HIGH | MEDIUM | P1-11 |
| P1-24 | Implement `core/ui/overlays/ProgressBar.tsx` for angle progress | MEDIUM | LOW | P1-03 |
| P1-25 | Implement `core/ui/feedback/SuccessAnimation.tsx` (checkmark + sparkle) | MEDIUM | MEDIUM | P1-03 |
| P1-26 | Implement `core/ui/feedback/CaptureFlash.tsx` for capture feedback | LOW | LOW | P1-03 |
| P1-27 | Implement `core/hooks/useHaptics.ts` for haptic feedback | LOW | LOW | P1-02 |
| P1-28 | Implement `core/ui/theme/ThemeProvider.tsx` with default theme | MEDIUM | LOW | P1-09 |

### 1.8 App Screens
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P1-29 | Implement Landing Screen (`app/page.tsx`) with camera permission request | HIGH | MEDIUM | P1-13, P1-28 |
| P1-30 | Implement Capture Screen (`app/capture/page.tsx`) with full capture flow | HIGH | HIGH | P1-20, P1-22, P1-23, P1-24 |
| P1-31 | Implement Review Screen (`app/review/page.tsx`) with thumbnail grid and retake | HIGH | MEDIUM | P1-30 |
| P1-32 | Implement Success Screen (`app/success/page.tsx`) with celebration | MEDIUM | LOW | P1-31 |
| P1-33 | Implement app layout (`app/layout.tsx`) with providers | HIGH | LOW | P1-13, P1-28 |

### 1.9 Storage & Utilities
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P1-34 | Implement `lib/storage.ts` for localStorage capture persistence | MEDIUM | LOW | P1-02 |
| P1-35 | Implement `lib/utils.ts` with image data URL utilities | LOW | LOW | P1-02 |

### 1.10 Integration & Deployment
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P1-36 | Integrate all components in Capture Screen end-to-end | HIGH | MEDIUM | P1-30 |
| P1-37 | Test full user flow (Landing → Capture → Review → Success) | HIGH | MEDIUM | P1-36 |
| P1-38 | Deploy to Railway and test on mobile devices | HIGH | LOW | P1-37 |

---

## Phase 2: Model Training & Integration

**Phase 1 Implementation Notes:**
- Training data exists at `training-data/sneaker-training-data/` with 8 folders (box ~598, others ~300 each)
- PlaceholderAdapter returns random predictions - real model will use TFJSAdapter
- `src/core/ml/adapters/TFJSAdapter.ts` already has real TFJS loader infrastructure
- Model config in sneaker profile: `inputSize: [224, 224]`, 8 labels matching folder names
- Detection config: `confidenceThreshold: 0.75`, `minFramesForCapture: 3`

### 2.1 Training Data Preprocessing
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P2-01 | Create `scripts/training/preprocess.py` to convert HEIC → JPEG with pillow-heif | HIGH | MEDIUM | Phase 1 complete |
| P2-02 | Run preprocessing on all images, verify output count matches input | HIGH | LOW | P2-01 |
| P2-03 | Create train/validation split (85/15) with stratified sampling | HIGH | LOW | P2-02 |

### 2.2 Model Training
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P2-04 | Create `scripts/training/train.py` with MobileNetV3-Small transfer learning using TensorFlow | HIGH | HIGH | P2-03 |
| P2-05 | Train model with data augmentation (rotation, brightness, flip) | HIGH | MEDIUM | P2-04 |
| P2-06 | Create `scripts/training/evaluate.py` for per-class accuracy and confusion matrix | MEDIUM | MEDIUM | P2-05 |
| P2-07 | Evaluate model (target >85% per angle, check for class imbalance issues with box) | HIGH | LOW | P2-06 |

### 2.3 Model Export & Integration
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P2-08 | Create `scripts/training/export_tfjs.py` to export to TensorFlow.js graph model format | HIGH | MEDIUM | P2-07 |
| P2-09 | Export model to `public/models/sneaker-angles/model.json` with weight shards | HIGH | LOW | P2-08 |
| P2-10 | Update sneaker profile to set `usePlaceholder: false` and verify TFJSAdapter loads | HIGH | LOW | P2-09 |
| P2-11 | Tune confidence threshold in profile based on validation set performance | MEDIUM | MEDIUM | P2-10 |
| P2-12 | End-to-end test: capture all 8 angles with real sneakers using web app | HIGH | MEDIUM | P2-11 |

---

## Phase 3: Polish

### 3.1 Performance Optimization
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P3-01 | Implement frame throttling (process every 2nd/3rd frame) | MEDIUM | LOW | Phase 2 complete |
| P3-02 | Add Web Worker for off-main-thread inference if needed | LOW | HIGH | P3-01 |
| P3-03 | Optimize model loading (lazy load after camera permission) | MEDIUM | LOW | Phase 2 complete |

### 3.2 UX Polish
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P3-04 | Add Lottie celebration animation on Success screen | LOW | LOW | Phase 2 complete |
| P3-05 | Implement onboarding screen with animated preview | LOW | MEDIUM | Phase 2 complete |
| P3-06 | Add loading states and transitions between screens | MEDIUM | LOW | Phase 2 complete |
| P3-07 | Polish silhouette SVGs (professional design) | LOW | MEDIUM | Phase 2 complete |

### 3.3 Error Handling & Edge Cases
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P3-08 | Implement comprehensive error states (permission denied, camera not found, etc.) | MEDIUM | MEDIUM | Phase 2 complete |
| P3-09 | Add graceful degradation (manual-only mode on ML failure) | MEDIUM | LOW | P3-08 |
| P3-10 | Add retry mechanisms for model loading failures | LOW | LOW | P3-08 |

### 3.4 Documentation & Cleanup
| ID | Task | Priority | Est. Complexity | Dependencies |
|----|------|----------|-----------------|--------------|
| P3-11 | Write README with setup and deployment instructions | MEDIUM | LOW | Phase 2 complete |
| P3-12 | Add inline code documentation for core modules | LOW | LOW | Phase 2 complete |
| P3-13 | Final accessibility review and improvements | MEDIUM | MEDIUM | Phase 2 complete |

---

## Execution Order Summary

### Critical Path (Must Complete First)
1. P1-01 → P1-02 → P1-03 (Project setup)
2. P1-06, P1-07, P1-08 (Core types)
3. P1-13 → P1-14 (Camera module)
4. P1-16 → P1-17 (ML placeholder)
5. P1-19 → P1-20 (Capture session)
6. P1-22, P1-23 (Core overlays)
7. P1-29 → P1-30 → P1-31 → P1-32 (Screens)
8. P1-36 → P1-37 → P1-38 (Integration & deploy)

### Parallel Work Opportunities
- P1-10, P1-11 (Profile + SVGs) can run parallel to camera/ML work
- P1-22, P1-23, P1-24 (UI overlays) can be developed in parallel
- P1-25, P1-26, P1-27 (Feedback components) are independent
- P1-34, P1-35 (Utils) can be done anytime after P1-02

### Dependencies Graph
```
P1-01 (Init)
  ├── P1-02 (Structure)
  │     ├── P1-06, P1-07, P1-08, P1-09 (Types)
  │     │     └── P1-10 (Sneaker profile)
  │     │           └── P1-12 (Export)
  │     ├── P1-11 (SVGs)
  │     └── P1-34, P1-35 (Utils)
  └── P1-03 (Dependencies)
        ├── P1-13 (CameraProvider)
        │     └── P1-14 (useCamera)
        │           └── P1-15 (frameUtils)
        ├── P1-16 (TFJSAdapter)
        │     ├── P1-17 (useInference)
        │     └── P1-18 (ModelRegistry)
        ├── P1-22, P1-23, P1-24 (Overlays)
        ├── P1-25, P1-26 (Feedback)
        └── P1-27 (Haptics)

P1-07 + P1-17 → P1-19 (CaptureSession)
                  └── P1-20 (useCaptureSession)
                        └── P1-21 (Manual fallback)

P1-09 → P1-28 (ThemeProvider)

P1-13 + P1-28 → P1-29 (Landing)
P1-20 + P1-22 + P1-23 + P1-24 → P1-30 (Capture)
P1-30 → P1-31 (Review)
P1-31 → P1-32 (Success)
P1-13 + P1-28 → P1-33 (Layout)

All screens → P1-36 (Integration)
P1-36 → P1-37 (Testing)
P1-37 → P1-38 (Deploy)
```

---

## Task Count Summary

| Phase | Tasks | HIGH Priority | MEDIUM Priority | LOW Priority |
|-------|-------|---------------|-----------------|--------------|
| Phase 1 | 38 | 22 | 12 | 4 |
| Phase 2 | 12 | 9 | 3 | 0 |
| Phase 3 | 13 | 0 | 8 | 5 |
| **Total** | **63** | **31** | **23** | **9** |

---

## Validation Notes (from /spec:validate)

Recommendations incorporated:
1. **Defer onboarding screen to Phase 3** - Moved to P3-05
2. **Simplify silhouettes for Phase 1** - P1-11 uses simple outlines, polish in P3-07
3. **Direct profile export** - P1-12 simplified to direct export (no registry needed)
4. **Cut AudioCue.ts** - Not included in task list (was never in spec)
