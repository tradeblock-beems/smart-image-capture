/**
 * Capture Session Types
 * Defines state machine and session data structures
 */

/**
 * Capture state machine states
 * IDLE → DETECTING → LOCKED → CAPTURING → CAPTURED
 */
export type CaptureState =
  | { status: 'idle' }
  | { status: 'detecting'; confidence: number; framesAtThreshold: number }
  | { status: 'locked'; confidence: number }
  | { status: 'capturing' }
  | { status: 'captured'; imageData: string };

/** Overall session state */
export interface CaptureSessionState {
  /** Index of current angle in profile.angles array */
  currentAngleIndex: number;
  /** Map of angleId -> captured image data */
  captures: Map<string, CapturedImage>;
  /** When the session started */
  sessionStartTime: Date;
  /** Whether session is complete (all required angles captured) */
  isComplete: boolean;
  /** Current capture state machine status */
  captureState: CaptureState;
  /** Seconds since current angle started (for manual capture timer) */
  secondsOnCurrentAngle: number;
  /** Consecutive inference errors count */
  consecutiveInferenceErrors: number;
  /** Whether in manual-only mode (ML inference disabled) */
  isManualOnlyMode: boolean;
}

/** Data for a single captured image */
export interface CapturedImage {
  /** Which angle this was captured for */
  angleId: string;
  /** Base64 data URL of the image */
  imageDataUrl: string;
  /** Confidence score at capture time (0-1) */
  confidence: number;
  /** Whether user manually triggered capture */
  wasManual: boolean;
  /** When the capture occurred */
  timestamp: Date;
}

/** Actions that can be dispatched to the capture session */
export type CaptureSessionAction =
  | { type: 'START_SESSION' }
  | { type: 'UPDATE_DETECTION'; confidence: number }
  | { type: 'LOCK_CAPTURE' }
  | { type: 'EXECUTE_CAPTURE'; imageDataUrl: string; wasManual: boolean }
  | { type: 'NEXT_ANGLE' }
  | { type: 'RETAKE_ANGLE'; angleId: string }
  | { type: 'SKIP_ANGLE' }
  | { type: 'GO_BACK' }
  | { type: 'TICK_TIMER' }
  | { type: 'RESET_SESSION' }
  | { type: 'INFERENCE_ERROR' }
  | { type: 'INFERENCE_SUCCESS' };

/** Session completion result */
export interface CaptureSessionResult {
  /** All captured images */
  captures: CapturedImage[];
  /** Total session duration in seconds */
  durationSeconds: number;
  /** Profile ID used for this session */
  profileId: string;
  /** How many angles were manually captured */
  manualCaptureCount: number;
  /** Average confidence score */
  averageConfidence: number;
}
