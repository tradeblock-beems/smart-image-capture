/**
 * Capture Session State Machine
 * Manages the state transitions for angle capture
 */

import {
  CaptureState,
  CaptureSessionState,
  CapturedImage,
  CaptureSessionAction,
  CaptureSessionResult,
} from './types';
import { ObjectProfile, AngleDefinition } from '../../profiles/types';

/**
 * Initial capture state
 */
export const initialCaptureState: CaptureState = { status: 'idle' };

/**
 * Create initial session state for a profile
 */
export function createInitialSessionState(
  profile: ObjectProfile
): CaptureSessionState {
  return {
    currentAngleIndex: 0,
    captures: new Map(),
    sessionStartTime: new Date(),
    isComplete: false,
    captureState: { status: 'idle' },
    secondsOnCurrentAngle: 0,
    consecutiveInferenceErrors: 0,
    isManualOnlyMode: false,
  };
}

/**
 * Get the current angle from session state
 */
export function getCurrentAngle(
  state: CaptureSessionState,
  profile: ObjectProfile
): AngleDefinition {
  return profile.angles[state.currentAngleIndex];
}

/**
 * Check if all required angles are captured
 */
export function areRequiredAnglesCaptured(
  state: CaptureSessionState,
  profile: ObjectProfile
): boolean {
  return profile.requiredAngles.every((angleId) => state.captures.has(angleId));
}

/**
 * Extract confidence value from CaptureState
 * Returns 0 if state doesn't have confidence
 */
export function getConfidenceFromState(captureState: CaptureState): number {
  if (captureState.status === 'detecting' || captureState.status === 'locked') {
    return captureState.confidence;
  }
  return 0;
}

/**
 * Check if the session is in active capture mode (detecting or locked)
 */
export function isSessionActive(sessionState: CaptureSessionState): boolean {
  const status = sessionState.captureState.status;
  return status === 'detecting' || status === 'locked';
}

/**
 * Capture session reducer
 */
export function captureSessionReducer(
  state: CaptureSessionState,
  action: CaptureSessionAction,
  profile: ObjectProfile
): CaptureSessionState {
  switch (action.type) {
    case 'START_SESSION':
      return {
        ...createInitialSessionState(profile),
        captureState: { status: 'detecting', confidence: 0, framesAtThreshold: 0 },
      };

    case 'UPDATE_DETECTION': {
      const threshold = profile.detection.confidenceThreshold;
      const currentState = state.captureState;

      if (currentState.status !== 'detecting' && currentState.status !== 'locked') {
        return state;
      }

      if (action.confidence >= threshold) {
        const framesAtThreshold =
          currentState.status === 'detecting'
            ? currentState.framesAtThreshold + 1
            : currentState.status === 'locked'
            ? profile.detection.minFramesForCapture
            : 1;

        if (framesAtThreshold >= profile.detection.minFramesForCapture) {
          return {
            ...state,
            captureState: { status: 'locked', confidence: action.confidence },
          };
        }

        return {
          ...state,
          captureState: {
            status: 'detecting',
            confidence: action.confidence,
            framesAtThreshold,
          },
        };
      }

      // Confidence dropped below threshold
      return {
        ...state,
        captureState: {
          status: 'detecting',
          confidence: action.confidence,
          framesAtThreshold: 0,
        },
      };
    }

    case 'LOCK_CAPTURE':
      if (state.captureState.status !== 'detecting') {
        return state;
      }
      return {
        ...state,
        captureState: {
          status: 'locked',
          confidence: state.captureState.confidence,
        },
      };

    case 'EXECUTE_CAPTURE': {
      const currentAngle = getCurrentAngle(state, profile);
      const confidence = getConfidenceFromState(state.captureState);

      const capturedImage: CapturedImage = {
        angleId: currentAngle.id,
        imageDataUrl: action.imageDataUrl,
        confidence,
        wasManual: action.wasManual,
        timestamp: new Date(),
      };

      const newCaptures = new Map(state.captures);
      newCaptures.set(currentAngle.id, capturedImage);

      return {
        ...state,
        captures: newCaptures,
        captureState: { status: 'captured', imageData: action.imageDataUrl },
      };
    }

    case 'NEXT_ANGLE': {
      const nextIndex = state.currentAngleIndex + 1;
      const isComplete =
        nextIndex >= profile.angles.length ||
        areRequiredAnglesCaptured(
          { ...state, currentAngleIndex: nextIndex },
          profile
        );

      if (nextIndex >= profile.angles.length) {
        return {
          ...state,
          isComplete: true,
          captureState: { status: 'idle' },
        };
      }

      return {
        ...state,
        currentAngleIndex: nextIndex,
        isComplete,
        captureState: { status: 'detecting', confidence: 0, framesAtThreshold: 0 },
        secondsOnCurrentAngle: 0,
        consecutiveInferenceErrors: 0, // Reset per-angle error tracking
      };
    }

    case 'RETAKE_ANGLE': {
      const angleIndex = profile.angles.findIndex(
        (a) => a.id === action.angleId
      );
      if (angleIndex === -1) return state;

      const newCaptures = new Map(state.captures);
      newCaptures.delete(action.angleId);

      return {
        ...state,
        currentAngleIndex: angleIndex,
        captures: newCaptures,
        isComplete: false,
        captureState: { status: 'detecting', confidence: 0, framesAtThreshold: 0 },
        secondsOnCurrentAngle: 0,
        consecutiveInferenceErrors: 0, // Reset per-angle error tracking
      };
    }

    case 'SKIP_ANGLE': {
      const currentAngle = getCurrentAngle(state, profile);
      const isOptional = profile.optionalAngles?.includes(currentAngle.id);

      if (!isOptional) {
        return state; // Can't skip required angles
      }

      const nextIndex = state.currentAngleIndex + 1;
      if (nextIndex >= profile.angles.length) {
        return {
          ...state,
          isComplete: true,
          captureState: { status: 'idle' },
        };
      }

      return {
        ...state,
        currentAngleIndex: nextIndex,
        captureState: { status: 'detecting', confidence: 0, framesAtThreshold: 0 },
        secondsOnCurrentAngle: 0,
        consecutiveInferenceErrors: 0, // Reset per-angle error tracking
      };
    }

    case 'GO_BACK': {
      if (state.currentAngleIndex === 0) return state;

      return {
        ...state,
        currentAngleIndex: state.currentAngleIndex - 1,
        captureState: { status: 'detecting', confidence: 0, framesAtThreshold: 0 },
        secondsOnCurrentAngle: 0,
        consecutiveInferenceErrors: 0, // Reset per-angle error tracking
      };
    }

    case 'TICK_TIMER':
      return {
        ...state,
        secondsOnCurrentAngle: state.secondsOnCurrentAngle + 1,
      };

    case 'RESET_SESSION':
      return createInitialSessionState(profile);

    case 'INFERENCE_ERROR': {
      const newErrorCount = state.consecutiveInferenceErrors + 1;
      const shouldEnterManualMode = newErrorCount >= 5;

      return {
        ...state,
        consecutiveInferenceErrors: newErrorCount,
        // Manual-only mode is permanent for the session once activated.
        // This prevents confusing mode switching. User can refresh to restart.
        isManualOnlyMode: shouldEnterManualMode || state.isManualOnlyMode,
      };
    }

    case 'INFERENCE_SUCCESS':
      return {
        ...state,
        consecutiveInferenceErrors: 0,
      };

    default:
      return state;
  }
}

/**
 * Build session result from completed session
 */
export function buildSessionResult(
  state: CaptureSessionState,
  profileId: string
): CaptureSessionResult {
  const captures = Array.from(state.captures.values());
  const durationSeconds = Math.floor(
    (new Date().getTime() - state.sessionStartTime.getTime()) / 1000
  );
  const manualCaptureCount = captures.filter((c) => c.wasManual).length;
  const averageConfidence =
    captures.length > 0
      ? captures.reduce((sum, c) => sum + c.confidence, 0) / captures.length
      : 0;

  return {
    captures,
    durationSeconds,
    profileId,
    manualCaptureCount,
    averageConfidence,
  };
}
