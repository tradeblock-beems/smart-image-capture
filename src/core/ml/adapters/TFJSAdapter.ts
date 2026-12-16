'use client';

import * as tf from '@tensorflow/tfjs';
import { ModelAdapter } from '../types';
import { prepareFrameForModel } from '../../camera/frameUtils';

/**
 * TensorFlow.js Model Adapter
 * Handles loading and inference for TFJS models.
 *
 * The model is a TFJS *graph model* (SavedModel -> tensorflowjs_converter
 * --output_format=tfjs_graph_model). A Keras-3 layers-model export does not
 * load in tfjs 4.x ("An InputLayer should be passed either a batchInputShape
 * or an inputShape"), so don't switch back to tf.loadLayersModel without
 * re-running the model swap check (constitution §11).
 *
 * Contract (unchanged by the format): input float32 [N, 224, 224, 3] RGB in
 * [0,1]; output [N, 8] softmax probabilities in labels.json order.
 */

/** Batch sizes to pre-compile: upright only, and upright + two rotations */
const WARMUP_BATCH_SIZES = [1, 3];

/** Rotate an NHWC batch of square images clockwise */
function rotateClockwise(x: tf.Tensor4D, degrees: 90 | 270): tf.Tensor4D {
  const swapped = tf.transpose(x, [0, 2, 1, 3]);
  // 90° CW: flip columns after the transpose; 270° CW: flip rows
  return tf.reverse(swapped, degrees === 90 ? 2 : 1);
}
export class TFJSAdapter implements ModelAdapter {
  private model: tf.GraphModel | null = null;
  private inputSize: [number, number];
  public isReady = false;

  constructor(inputSize: [number, number] = [224, 224]) {
    this.inputSize = inputSize;
  }

  /** Run the model and return the single output tensor (caller disposes). */
  private run(input: tf.Tensor): tf.Tensor {
    if (!this.model) {
      throw new Error('Model not loaded');
    }
    const result = this.model.predict(input);
    if (result instanceof tf.Tensor) {
      return result;
    }
    // Single-output model; tolerate array / named-map shapes defensively.
    const outputs = Array.isArray(result) ? result : Object.values(result);
    const [first, ...rest] = outputs;
    rest.forEach((t) => t.dispose());
    if (!first) {
      throw new Error('Model returned no output');
    }
    return first;
  }

  async load(modelPath: string): Promise<void> {
    try {
      // Ensure WebGL backend is initialized
      await tf.ready();

      // Load the graph model
      this.model = await tf.loadGraphModel(`${modelPath}/model.json`);

      // Warmup runs compile shaders per input shape (so the first rotated
      // batch doesn't stall); they also validate the output shape
      for (const batchSize of WARMUP_BATCH_SIZES) {
        const warmupInput = tf.zeros([batchSize, this.inputSize[0], this.inputSize[1], 3]);
        try {
          const warmupResult = this.run(warmupInput);
          warmupResult.dispose();
        } finally {
          warmupInput.dispose();
        }
      }

      this.isReady = true;
    } catch (error) {
      this.isReady = false;
      this.model?.dispose();
      this.model = null;
      throw error;
    }
  }

  async predict(imageData: ImageData, rotations: Array<90 | 270> = []): Promise<number[][]> {
    if (!this.model || !this.isReady) {
      throw new Error('Model not loaded');
    }

    // Prepare input tensor
    const normalized = prepareFrameForModel(imageData, this.inputSize);

    // Upright frame plus rotated copies, classified in one batch
    const inputTensor = tf.tidy(() => {
      const upright = tf.tensor4d(normalized, [1, this.inputSize[0], this.inputSize[1], 3]);
      if (rotations.length === 0) return upright;
      return tf.concat([upright, ...rotations.map((r) => rotateClockwise(upright, r))]);
    });

    let outputTensor: tf.Tensor | null = null;
    try {
      // Run inference
      outputTensor = this.run(inputTensor);

      // Split the flat [k * classes] probabilities into one vector per orientation
      const flat = Array.from(await outputTensor.data());
      const numClasses = flat.length / (rotations.length + 1);
      return Array.from({ length: rotations.length + 1 }, (_, i) =>
        flat.slice(i * numClasses, (i + 1) * numClasses)
      );
    } finally {
      // Cleanup tensors
      inputTensor.dispose();
      outputTensor?.dispose();
    }
  }

  dispose(): void {
    if (this.model) {
      this.model.dispose();
      this.model = null;
    }
    this.isReady = false;
  }
}

/**
 * Placeholder Model Adapter
 * Returns random probabilities for UI testing before real model is trained
 */
export class PlaceholderAdapter implements ModelAdapter {
  private numClasses: number;
  public isReady = false;
  private simulatedDelay: number;

  constructor(numClasses: number = 8, simulatedDelay: number = 50) {
    this.numClasses = numClasses;
    this.simulatedDelay = simulatedDelay;
  }

  async load(_modelPath: string): Promise<void> {
    // Simulate loading time
    await new Promise((resolve) => setTimeout(resolve, 500));
    this.isReady = true;
  }

  async predict(_imageData: ImageData, rotations: Array<90 | 270> = []): Promise<number[][]> {
    if (!this.isReady) {
      throw new Error('Model not loaded');
    }

    // Simulate inference delay
    await new Promise((resolve) => setTimeout(resolve, this.simulatedDelay));

    // Random probabilities (normalized to sum to 1), one vector per orientation
    return Array.from({ length: rotations.length + 1 }, () => {
      const raw = Array(this.numClasses)
        .fill(0)
        .map(() => Math.random());
      const sum = raw.reduce((a, b) => a + b, 0);
      return raw.map((v) => v / sum);
    });
  }

  dispose(): void {
    this.isReady = false;
  }
}

/**
 * Create the appropriate adapter based on configuration
 */
export function createModelAdapter(
  type: 'tfjs' | 'placeholder',
  options: {
    inputSize?: [number, number];
    numClasses?: number;
    simulatedDelay?: number;
  } = {}
): ModelAdapter {
  if (type === 'placeholder') {
    return new PlaceholderAdapter(options.numClasses, options.simulatedDelay);
  }
  return new TFJSAdapter(options.inputSize);
}
