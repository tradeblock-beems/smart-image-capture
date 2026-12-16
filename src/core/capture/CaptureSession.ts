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
import { ObjectProfile, AngleDefinition, AngleDetectionConfig } from '../../profiles/types';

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
    awaitingRearm: false,
    rearmFramesBelow: 0,
  };
}

/**
 * Whether moving from one angle to the next needs a re-arm: they share a model
 * class, so the subject still in view could be captured again as the next angle
 */
export function needsRearm(previous: AngleDefinition, next: AngleDefinition): boolean {
  return next.detection.classIndices.some((i) => previous.detection.classIndices.includes(i));
}

/**
 * State for moving to another angle (fresh detection, timers reset)
 */
function enterAngle(
  state: CaptureSessionState,
  profile: ObjectProfile,
  index: number,
  awaitingRearm: boolean
): CaptureSessionState {
  return {
    ...state,
    currentAngleIndex: index,
    captureState: { status: 'detecting', confidence: 0, framesAtThreshold: 0 },
    secondsOnCurrentAngle: 0,
    consecutiveInferenceErrors: 0, // Reset per-angle error tracking
    awaitingRearm,
    rearmFramesBelow: 0,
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
 * Hold countdown progress while locked on target, or null when not holding.
 * `now` must use the same clock as UPDATE_DETECTION timestamps (performance.now()).
 */
export function getHoldProgress(
  captureState: CaptureState,
  now: number,
  profile: ObjectProfile
): { progress: number; secondsLeft: number } | null {
  if (captureState.status !== 'locked') return null;
  const holdMs = profile.detection.holdDuration * 1000;
  const elapsed = Math.max(0, now - captureState.holdStartedAt);
  return {
    progress: Math.min(1, elapsed / holdMs),
    secondsLeft: Math.max(0, Math.ceil((holdMs - elapsed) / 1000)),
  };
}

/**
 * Score for an angle from per-orientation probabilities: the angle's classes are
 * summed, then the best orientation wins. 0 for no input.
 */
export function getAngleScore(
  probabilitiesByRotation: number[][],
  detection: AngleDetectionConfig
): number {
  return probabilitiesByRotation.reduce(
    (best, p) => Math.max(best, detection.classIndices.reduce((sum, i) => sum + (p[i] ?? 0), 0)),
    0
  );
}

/**
 * Score bar for an angle: its own override, else the profile default
 */
export function getAngleThreshold(angle: AngleDefinition, profile: ObjectProfile): number {
  return angle.detection.confidenceThreshold ?? profile.detection.confidenceThreshold;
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
      const { minFramesForCapture } = profile.detection;
      const currentState = state.captureState;
      const atThreshold = action.confidence >= getAngleThreshold(getCurrentAngle(state, profile), profile);

      if (currentState.status === 'locked') {
        // Holding: brief dips are tolerated; a sustained drop cancels the hold
        const framesBelow = atThreshold ? 0 : currentState.framesBelow + 1;
        if (framesBelow >= minFramesForCapture) {
          return {
            ...state,
            captureState: { status: 'detecting', confidence: action.confidence, framesAtThreshold: 0 },
          };
        }
        return {
          ...state,
          captureState: { ...currentState, confidence: action.confidence, framesBelow },
        };
      }

      if (currentState.status !== 'detecting') {
        return state;
      }

      if (state.awaitingRearm) {
        // Same subject as the previous angle may still be in view: wait for the
        // score to drop before a hold can start
        const rearmFramesBelow = atThreshold ? 0 : state.rearmFramesBelow + 1;
        return {
          ...state,
          awaitingRearm: rearmFramesBelow < minFramesForCapture,
          rearmFramesBelow,
          captureState: { status: 'detecting', confidence: action.confidence, framesAtThreshold: 0 },
        };
      }

      const framesAtThreshold = atThreshold ? currentState.framesAtThreshold + 1 : 0;
      if (framesAtThreshold >= minFramesForCapture) {
        // Start the hold countdown; capture fires after holdDuration
        return {
          ...state,
          captureState: {
            status: 'locked',
            confidence: action.confidence,
            holdStartedAt: action.timestamp,
            framesBelow: 0,
          },
        };
      }

      return {
        ...state,
        captureState: { status: 'detecting', confidence: action.confidence, framesAtThreshold },
      };
    }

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
      // The flow walks every angle; optional ones are skipped, not bypassed
      const nextIndex = state.currentAngleIndex + 1;
      if (nextIndex >= profile.angles.length) {
        return {
          ...state,
          isComplete: true,
          captureState: { status: 'idle' },
        };
      }

      return enterAngle(
        state,
        profile,
        nextIndex,
        needsRearm(profile.angles[state.currentAngleIndex], profile.angles[nextIndex])
      );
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
        awaitingRearm: false,
        rearmFramesBelow: 0,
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

      return enterAngle(
        state,
        profile,
        nextIndex,
        needsRearm(currentAngle, profile.angles[nextIndex])
      );
    }

    case 'GO_BACK': {
      if (state.currentAngleIndex === 0) return state;

      return enterAngle(state, profile, state.currentAngleIndex - 1, false);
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

    case 'CANCEL_HOLD':
      // e.g. the phone rotated mid-countdown: the user re-frames, then holds again
      return state.captureState.status === 'locked'
        ? { ...state, captureState: { status: 'detecting', confidence: 0, framesAtThreshold: 0 } }
        : state;

    case 'ENTER_MANUAL_ONLY':
      // Used when the model fails to load; permanent for the session like above
      return {
        ...state,
        isManualOnlyMode: true,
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
