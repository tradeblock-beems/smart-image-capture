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
  isSessionActive,
  buildSessionResult,
} from './CaptureSession';
import { useInference, InferenceResult } from '../ml';

interface UseCaptureSessionOptions {
  /** Object profile to use */
  profile: ObjectProfile;
  /** Function to capture current frame as data URL */
  captureFrame: () => string | null;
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
  /** Process a camera frame */
  processFrame: (imageData: ImageData) => Promise<void>;
  /** Manually capture current frame */
  manualCapture: () => void;
  /** Retake a specific angle */
  retakeAngle: (angleId: string) => void;
  /** Skip current angle (if optional) */
  skipAngle: () => void;
  /** Go back to previous angle */
  goBack: () => void;
  /** Reset the session */
  resetSession: () => void;
  /** Whether manual capture is available */
  canManualCapture: boolean;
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

  const lastInferenceRef = useRef<InferenceResult | null>(null);
  const timerRef = useRef<NodeJS.Timeout>();
  const isCapturingRef = useRef(false);

  const currentAngle = getCurrentAngle(state, profile);
  const isActive = isSessionActive(state);

  const canManualCapture =
    isActive &&
    (state.isManualOnlyMode || state.secondsOnCurrentAngle >= profile.detection.manualCaptureDelay);

  // Load model on mount
  useEffect(() => {
    if (modelStatus === 'idle') {
      loadModel();
    }
  }, [modelStatus, loadModel]);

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
      if (!isActive || isCapturingRef.current || modelStatus !== 'ready') {
        return;
      }

      // Skip ML inference if in manual-only mode
      if (state.isManualOnlyMode) {
        return;
      }

      try {
        const result = await predict(imageData);
        if (!result) {
          dispatch({ type: 'INFERENCE_ERROR' });
          return;
        }

        // Mark successful inference
        dispatch({ type: 'INFERENCE_SUCCESS' });
        lastInferenceRef.current = result;

        // Get confidence for current target angle
        const targetAngle = getCurrentAngle(state, profile);
        const targetPrediction = result.predictions.find(
          (p) => p.classIndex === targetAngle.detection.classIndex
        );

        if (!targetPrediction) return;

        dispatch({
          type: 'UPDATE_DETECTION',
          confidence: targetPrediction.confidence,
        });

        // Check for auto-capture
        if (state.captureState.status === 'locked') {
          isCapturingRef.current = true;

          // Capture the image
          const imageDataUrl = captureFrame();
          if (imageDataUrl) {
            dispatch({
              type: 'EXECUTE_CAPTURE',
              imageDataUrl,
              wasManual: false,
            });

            // Notify callback
            const capture: CapturedImage = {
              angleId: targetAngle.id,
              imageDataUrl,
              confidence: targetPrediction.confidence,
              wasManual: false,
              timestamp: new Date(),
            };
            onAngleCapture?.(capture);

            // Move to next angle after brief delay
            setTimeout(() => {
              dispatch({ type: 'NEXT_ANGLE' });
              isCapturingRef.current = false;
            }, 300);
          } else {
            isCapturingRef.current = false;
          }
        }
      } catch (error) {
        console.error('Inference error:', error);
        dispatch({ type: 'INFERENCE_ERROR' });
      }
    },
    [
      isActive,
      modelStatus,
      predict,
      state.isManualOnlyMode,
      state.captureState.status,
      state,
      profile,
      captureFrame,
      onAngleCapture,
    ]
  );

  const manualCapture = useCallback(() => {
    if (!canManualCapture || isCapturingRef.current) return;

    isCapturingRef.current = true;
    const imageDataUrl = captureFrame();

    if (imageDataUrl) {
      const confidence = getConfidenceFromState(state.captureState);

      dispatch({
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
      };
      onAngleCapture?.(capture);

      setTimeout(() => {
        dispatch({ type: 'NEXT_ANGLE' });
        isCapturingRef.current = false;
      }, 300);
    } else {
      isCapturingRef.current = false;
    }
  }, [canManualCapture, captureFrame, state.captureState, currentAngle, onAngleCapture]);

  const retakeAngle = useCallback((angleId: string) => {
    dispatch({ type: 'RETAKE_ANGLE', angleId });
  }, []);

  const skipAngle = useCallback(() => {
    dispatch({ type: 'SKIP_ANGLE' });
  }, []);

  const goBack = useCallback(() => {
    dispatch({ type: 'GO_BACK' });
  }, []);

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
    resetSession,
    canManualCapture,
    lastInference: lastInferenceRef.current,
    modelStatus,
  };
}
