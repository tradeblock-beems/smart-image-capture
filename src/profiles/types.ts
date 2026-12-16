/**
 * Object Profile Types
 * Defines the structure for pluggable object profiles (sneakers, watches, figurines, etc.)
 */

export interface ObjectProfile {
  /** Unique identifier for the profile */
  id: string;
  /** Human-readable name */
  displayName: string;
  /** All angles this profile requires/supports */
  angles: AngleDefinition[];
  /** ML model configuration */
  model: ModelConfig;
  /** Detection behavior settings */
  detection: DetectionConfig;
  /** Capture flow type */
  captureFlow: 'sequential' | 'freeform' | 'checklist';
  /** IDs of required angles (must capture) */
  requiredAngles: string[];
  /** IDs of optional angles (can skip) */
  optionalAngles?: string[];
  /** UI customization */
  ui: UIConfig;
}

export interface AngleDefinition {
  /** Unique identifier for the angle */
  id: string;
  /** Human-readable name (e.g., "Top View") */
  displayName: string;
  /** Description for user guidance */
  description: string;
  /** Detection configuration for this angle */
  detection: AngleDetectionConfig;
  /** Path to silhouette SVG asset */
  guideSvg: string;
  /** Instruction text shown during capture */
  guideInstructions: string;
}

export interface AngleDetectionConfig {
  /** Detection method type */
  type: 'classification';
  /** Model classes that count as this angle; their probabilities are summed */
  classIndices: number[];
  /** Extra clockwise rotations of the frame to classify; score = max over upright + these */
  testRotations?: Array<90 | 270>;
  /** Overrides DetectionConfig.confidenceThreshold for this angle */
  confidenceThreshold?: number;
}

export interface ModelConfig {
  /** ML framework type */
  type: 'tfjs' | 'tflite' | 'mediapipe';
  /** Path to model files (relative to public/) */
  path: string;
  /** Expected input dimensions [width, height] */
  inputSize: [number, number];
  /** Ordered list of class labels matching model output */
  labels: string[];
}

export interface DetectionConfig {
  /** Minimum confidence (0-1) to trigger capture */
  confidenceThreshold: number;
  /** Consecutive frames at threshold to start the hold (and below it to cancel the hold) */
  minFramesForCapture: number;
  /** Seconds the user must hold on target before auto-capture */
  holdDuration: number;
  /** Seconds before manual capture button appears */
  manualCaptureDelay: number;
}

export interface UIConfig {
  /** Map of angle IDs to overlay SVG paths */
  overlays: Record<string, string>;
  /** Optional theme overrides */
  theme?: Partial<CaptureTheme>;
  /** Optional animation overrides */
  animations?: {
    success?: string;
    celebration?: string;
  };
}

export interface CaptureTheme {
  /** Primary action color */
  primary: string;
  /** Success/captured state color */
  success: string;
  /** Warning/medium confidence color */
  warning: string;
  /** Detecting/low confidence color */
  detecting: string;
  /** Error state color */
  error: string;
  /** Background color */
  background: string;
  /** Surface/card color */
  surface: string;
  /** Primary text color */
  text: string;
  /** Secondary text color */
  textSecondary: string;
}
