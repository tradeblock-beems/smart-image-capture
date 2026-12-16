'use client';

import { useReducer, useCallback, useEffect, useRef } from 'react';
import { ObjectProfile, AngleDefinition } from '../../profiles/types';
import {
  CaptureSessionState,
  CapturedImage,
  CaptureSessionResult,
} from './types';
import {
  createInitialSessionState,
  captureSessionReducer,
  getCurrentAngle,
  getConfidenceFromState,
  getHoldProgress,
  getAngleScore,
  getAngleThreshold,
  isSessionActive,
  buildSessionResult,
} from './CaptureSession';
import { useInference, InferenceResult } from '../ml';
import { imageDataToDataUrl, rotateImageData, isBlankFrame } from '../camera/frameUtils';
import type { QuarterTurn } from '../camera/deviceOrientation';

interface UseCaptureSessionOptions {
  /** Object profile to use */
  profile: ObjectProfile;
  /** Capture the current frame for manual capture (ImageData is rotated and encoded here) */
  captureFrame: () => ImageData | string | null;
  /** Clockwise rotation to apply when saving (e.g. phone upside down); 0 = none */
  getSaveRotation?: () => QuarterTurn;
  /** Callback when an angle is captured */
  onAngleCapture?: (capture: CapturedImage) => void;
  /** Callback when session is complete */
  onSessionComplete?: (result: CaptureSessionResult) => void;
  /** Whether to use placeholder model */
  usePlaceholder?: boolean;
}

interface UseCaptureSessionReturn {
  /** Current session state */
  state: CaptureSessionState;
  /** Current angle definition */
  currentAngle: AngleDefinition;
  /** Whether the session is active */
  isActive: boolean;
  /** Start the capture session */
  startSession: () => void;
  /** Process a camera frame (classified and, when the hold completes, stored as-is) */
  processFrame: (imageData: ImageData) => Promise<void>;
  /** Manually capture current frame */
  manualCapture: () => void;
  /** Retake a specific angle */
  retakeAngle: (angleId: string) => void;
  /** Skip current angle (if optional) */
  skipAngle: () => void;
  /** Go back to previous angle */
  goBack: () => void;
  /** Cancel a running hold countdown (e.g. on rotation) */
  cancelHold: () => void;
  /** Reset the session */
  resetSession: () => void;
  /** Whether manual capture is available */
  canManualCapture: boolean;
  /** Whether processFrame would use a frame now (grab frames only then) */
  canAcceptFrame: () => boolean;
  /** Whether the current angle is optional (and can be skipped) */
  canSkip: boolean;
  /** Last inference result */
  lastInference: InferenceResult | null;
  /** Model loading status */
  modelStatus: 'idle' | 'loading' | 'ready' | 'error';
}

/**
 * Hook for managing a capture session
 */
export function useCaptureSession({
  profile,
  captureFrame,
  getSaveRotation,
  onAngleCapture,
  onSessionComplete,
  usePlaceholder = true,
}: UseCaptureSessionOptions): UseCaptureSessionReturn {

  const { status: modelStatusObj, loadModel, predict } = useInference({
    modelType: profile.model.type === 'tfjs' ? 'tfjs' : 'placeholder',
    modelPath: profile.model.path,
    inputSize: profile.model.inputSize,
    labels: profile.model.labels,
    usePlaceholder,
  });

  const modelStatus = modelStatusObj.status;

  // Reducer with profile bound
  const reducer = useCallback(
    (state: CaptureSessionState, action: Parameters<typeof captureSessionReducer>[1]) =>
      captureSessionReducer(state, action, profile),
    [profile]
  );

  const [state, dispatch] = useReducer(reducer, profile, createInitialSessionState);

  // Latest state for async frame processing; advanced locally between renders
  // so overlapping inferences don't act on a stale capture state
  const stateRef = useRef(state);
  stateRef.current = state;

  const dispatchTracked = useCallback(
    (action: Parameters<typeof captureSessionReducer>[1]) => {
      stateRef.current = captureSessionReducer(stateRef.current, action, profile);
      dispatch(action);
    },
    [profile]
  );

  const lastInferenceRef = useRef<InferenceResult | null>(null);

  // Rotate (if the phone was turned) and encode a frame for saving; a failed
  // rotation saves the photo unrotated rather than losing it (SC1)
  const encodeForSave = useCallback(
    (frame: ImageData): { imageDataUrl: string; autoRotated: QuarterTurn } => {
      let rotation = getSaveRotation?.() ?? 0;
      let toEncode = frame;
      if (rotation !== 0) {
        try {
          toEncode = rotateImageData(frame, rotation);
        } catch (error) {
          console.error('Auto-rotate failed, saving unrotated:', error);
          rotation = 0;
        }
      }
      // react-webcam's getScreenshot defaults: JPEG at quality 0.92
      return { imageDataUrl: imageDataToDataUrl(toEncode, 'image/jpeg', 0.92), autoRotated: rotation };
    },
    [getSaveRotation]
  );
  const timerRef = useRef<NodeJS.Timeout>();
  const isCapturingRef = useRef(false);
  // The frame loop doesn't await processFrame; skip frames while one is being classified
  const inFlightRef = useRef(false);
  // Blank frames skipped per angle (diagnostics for the test-run export)
  const blankRef = useRef<{ angleId: string; count: number; undrawn: boolean }>({ angleId: '', count: 0, undrawn: false });
  const blankStatsFor = (angleId: string) =>
    blankRef.current.angleId === angleId
      ? { blankFramesSkipped: blankRef.current.count, blankAlphaZero: blankRef.current.undrawn }
      : { blankFramesSkipped: 0, blankAlphaZero: false };

  const currentAngle = getCurrentAngle(state, profile);
  const isActive = isSessionActive(state);

  const canSkip = isActive && (profile.optionalAngles?.includes(currentAngle.id) ?? false);

  const canManualCapture =
    isActive &&
    (state.isManualOnlyMode || state.secondsOnCurrentAngle >= profile.detection.manualCaptureDelay);

  // Load model on mount
  useEffect(() => {
    if (modelStatus === 'idle') {
      loadModel();
    }
  }, [modelStatus, loadModel]);

  // Model failed to load: keep capturing manually instead of dead-ending (SC1)
  useEffect(() => {
    if (modelStatus === 'error' && isActive && !state.isManualOnlyMode) {
      dispatchTracked({ type: 'ENTER_MANUAL_ONLY' });
    }
  }, [modelStatus, isActive, state.isManualOnlyMode, dispatchTracked]);

  // Timer for manual capture countdown
  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => {
        dispatch({ type: 'TICK_TIMER' });
      }, 1000);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isActive]);

  const startSession = useCallback(() => {
    dispatch({ type: 'START_SESSION' });
  }, []);

  const processFrame = useCallback(
    async (imageData: ImageData) => {
      if (!isActive || isCapturingRef.current || inFlightRef.current || modelStatus !== 'ready') {
        return;
      }

      // Skip ML inference if in manual-only mode
      if (stateRef.current.isManualOnlyMode) {
        return;
      }

      // Frame time, on the same clock the UI uses for the hold countdown
      const frameTime = performance.now();
      // The angle this frame is classified for (rotations depend on it)
      const targetAngle = getCurrentAngle(stateRef.current, profile);

      // Never classify (or auto-save) a black / uniform / undrawn frame, e.g. a
      // stalled camera frame. It counts as a miss, so a blackout cancels a hold.
      const blank = isBlankFrame(imageData);
      if (blank.blank) {
        if (blankRef.current.angleId !== targetAngle.id) {
          blankRef.current = { angleId: targetAngle.id, count: 0, undrawn: false };
        }
        blankRef.current.count += 1;
        blankRef.current.undrawn ||= blank.undrawn;
        dispatchTracked({ type: 'UPDATE_DETECTION', confidence: 0, timestamp: frameTime });
        return;
      }

      inFlightRef.current = true;
      try {
        const result = await predict(imageData, targetAngle.detection.testRotations);
        if (!result) {
          dispatch({ type: 'INFERENCE_ERROR' });
          return;
        }

        // A capture may have started while this frame was being classified
        if (isCapturingRef.current) return;

        // Mark successful inference
        dispatch({ type: 'INFERENCE_SUCCESS' });
        lastInferenceRef.current = result;

        // Skip, back or retake may have changed the angle mid-inference
        if (getCurrentAngle(stateRef.current, profile).id !== targetAngle.id) return;

        const score = getAngleScore(result.probabilitiesByRotation, targetAngle.detection);

        dispatchTracked({
          type: 'UPDATE_DETECTION',
          confidence: score,
          timestamp: frameTime,
        });

        // Auto-capture once the hold completes, on a frame that is itself at
        // threshold, storing that same classified frame (not a fresh screenshot)
        const hold = getHoldProgress(stateRef.current.captureState, frameTime, profile);
        const frameAtThreshold = score >= getAngleThreshold(targetAngle, profile);
        if (hold && hold.progress >= 1 && frameAtThreshold) {
          isCapturingRef.current = true;

          let saved: { imageDataUrl: string; autoRotated: QuarterTurn } | null = null;
          try {
            saved = encodeForSave(imageData);
          } catch (error) {
            console.error('Frame encoding error:', error);
          }
          if (saved) {
            const { imageDataUrl, autoRotated } = saved;
            dispatchTracked({
              type: 'EXECUTE_CAPTURE',
              imageDataUrl,
              wasManual: false,
            });

            // Notify callback
            const capture: CapturedImage = {
              angleId: targetAngle.id,
              imageDataUrl,
              confidence: score,
              wasManual: false,
              timestamp: new Date(),
              autoRotated,
              ...blankStatsFor(targetAngle.id),
            };
            onAngleCapture?.(capture);

            // Move to next angle after brief delay
            setTimeout(() => {
              dispatchTracked({ type: 'NEXT_ANGLE' });
              isCapturingRef.current = false;
            }, 300);
          } else {
            isCapturingRef.current = false;
          }
        }
      } catch (error) {
        console.error('Inference error:', error);
        dispatch({ type: 'INFERENCE_ERROR' });
      } finally {
        inFlightRef.current = false;
      }
    },
    [isActive, modelStatus, predict, profile, dispatchTracked, onAngleCapture, encodeForSave]
  );

  const manualCapture = useCallback(() => {
    if (!canManualCapture || isCapturingRef.current) return;

    isCapturingRef.current = true;
    const frame = captureFrame();
    let imageDataUrl: string | null = null;
    let autoRotated: QuarterTurn = 0;
    if (typeof frame === 'string') {
      // Screenshot fallback: already encoded, saved as-is
      imageDataUrl = frame;
    } else if (frame) {
      try {
        ({ imageDataUrl, autoRotated } = encodeForSave(frame));
      } catch (error) {
        console.error('Frame encoding error:', error);
      }
    }

    if (imageDataUrl) {
      const confidence = getConfidenceFromState(state.captureState);

      dispatchTracked({
        type: 'EXECUTE_CAPTURE',
        imageDataUrl,
        wasManual: true,
      });

      const capture: CapturedImage = {
        angleId: currentAngle.id,
        imageDataUrl,
        confidence,
        wasManual: true,
        timestamp: new Date(),
        autoRotated,
        ...blankStatsFor(currentAngle.id),
      };
      onAngleCapture?.(capture);

      setTimeout(() => {
        dispatchTracked({ type: 'NEXT_ANGLE' });
        isCapturingRef.current = false;
      }, 300);
    } else {
      isCapturingRef.current = false;
    }
  }, [canManualCapture, captureFrame, encodeForSave, state.captureState, currentAngle, dispatchTracked, onAngleCapture]);

  const canAcceptFrame = useCallback(
    () =>
      isActive &&
      modelStatus === 'ready' &&
      !inFlightRef.current &&
      !isCapturingRef.current &&
      !stateRef.current.isManualOnlyMode,
    [isActive, modelStatus]
  );

  const retakeAngle = useCallback((angleId: string) => {
    dispatch({ type: 'RETAKE_ANGLE', angleId });
  }, []);

  const skipAngle = useCallback(() => {
    // Mid-capture, NEXT_ANGLE is already pending; skipping too would jump two angles
    if (isCapturingRef.current) return;
    dispatchTracked({ type: 'SKIP_ANGLE' });
  }, [dispatchTracked]);

  const goBack = useCallback(() => {
    dispatch({ type: 'GO_BACK' });
  }, []);

  const cancelHold = useCallback(() => {
    dispatchTracked({ type: 'CANCEL_HOLD' });
  }, [dispatchTracked]);

  const resetSession = useCallback(() => {
    dispatch({ type: 'RESET_SESSION' });
  }, []);

  // Check for session completion
  useEffect(() => {
    if (state.isComplete && onSessionComplete) {
      const result = buildSessionResult(state, profile.id);
      onSessionComplete(result);
    }
  }, [state.isComplete, state, profile.id, onSessionComplete]);

  return {
    state,
    currentAngle,
    isActive,
    startSession,
    processFrame,
    manualCapture,
    retakeAngle,
    skipAngle,
    goBack,
    cancelHold,
    resetSession,
    canManualCapture,
    canSkip,
    canAcceptFrame,
    lastInference: lastInferenceRef.current,
    modelStatus,
  };
}
