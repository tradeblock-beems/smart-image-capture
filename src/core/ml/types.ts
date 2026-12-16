/**
 * ML Inference Types
 * Defines model inference interfaces and result structures
 */

/** Result of a single inference run */
export interface InferenceResult {
  /** All class predictions with probabilities */
  predictions: ClassPrediction[];
  /** Time taken for inference in milliseconds */
  inferenceTime: number;
  /** Top predicted class */
  topPrediction: ClassPrediction;
  /** Probabilities per orientation: upright first, then each requested rotation */
  probabilitiesByRotation: number[][];
}

/** Single class prediction */
export interface ClassPrediction {
  /** Index in the model's output array */
  classIndex: number;
  /** Human-readable class name */
  className: string;
  /** Confidence score (0-1) */
  confidence: number;
}

/** Model adapter interface - implemented by TFJS, TFLite, etc. */
export interface ModelAdapter {
  /** Whether the model is loaded and ready */
  isReady: boolean;
  /** Load the model from the given path */
  load(modelPath: string): Promise<void>;
  /**
   * Run inference on image data, plus optional clockwise-rotated copies.
   * Returns one probability vector per orientation: upright, then each rotation.
   */
  predict(imageData: ImageData, rotations?: Array<90 | 270>): Promise<number[][]>;
  /** Dispose of the model and free memory */
  dispose(): void;
}

/** Configuration for model loading */
export interface ModelLoadConfig {
  /** Path to model files */
  modelPath: string;
  /** Expected input dimensions */
  inputSize: [number, number];
  /** Class labels in order */
  labels: string[];
  /** Optional warmup runs after loading */
  warmupRuns?: number;
}

/** Model loading status */
export type ModelStatus =
  | { status: 'idle' }
  | { status: 'loading'; progress?: number }
  | { status: 'ready' }
  | { status: 'error'; error: Error };
