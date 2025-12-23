'use client';

import * as tf from '@tensorflow/tfjs';
import { ModelAdapter } from '../types';
import { prepareFrameForModel } from '../../camera/frameUtils';

/**
 * TensorFlow.js Model Adapter
 * Handles loading and inference for TFJS models
 */
export class TFJSAdapter implements ModelAdapter {
  private model: tf.LayersModel | null = null;
  private inputSize: [number, number];
  public isReady = false;

  constructor(inputSize: [number, number] = [224, 224]) {
    this.inputSize = inputSize;
  }

  async load(modelPath: string): Promise<void> {
    try {
      // Ensure WebGL backend is initialized
      await tf.ready();

      // Load the model
      this.model = await tf.loadLayersModel(`${modelPath}/model.json`);
      this.isReady = true;

      // Warmup run to compile shaders
      const warmupInput = tf.zeros([1, this.inputSize[0], this.inputSize[1], 3]);
      const warmupResult = this.model.predict(warmupInput);
      if (Array.isArray(warmupResult)) {
        warmupResult.forEach((t) => t.dispose());
      } else {
        warmupResult.dispose();
      }
      warmupInput.dispose();
    } catch (error) {
      this.isReady = false;
      throw error;
    }
  }

  async predict(imageData: ImageData): Promise<number[]> {
    if (!this.model || !this.isReady) {
      throw new Error('Model not loaded');
    }

    // Prepare input tensor
    const normalized = prepareFrameForModel(imageData, this.inputSize);

    const inputTensor = tf.tensor4d(
      normalized,
      [1, this.inputSize[0], this.inputSize[1], 3]
    );

    // Run inference
    const outputTensor = this.model.predict(inputTensor);
    const output = Array.isArray(outputTensor)
      ? outputTensor[0]
      : outputTensor;

    // Get probabilities
    const probabilities = await (output as tf.Tensor).data();

    // Cleanup tensors
    inputTensor.dispose();
    if (Array.isArray(outputTensor)) {
      outputTensor.forEach((t) => t.dispose());
    } else {
      outputTensor.dispose();
    }

    return Array.from(probabilities);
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

  async predict(_imageData: ImageData): Promise<number[]> {
    if (!this.isReady) {
      throw new Error('Model not loaded');
    }

    // Simulate inference delay
    await new Promise((resolve) => setTimeout(resolve, this.simulatedDelay));

    // Generate random probabilities
    const raw = Array(this.numClasses)
      .fill(0)
      .map(() => Math.random());

    // Normalize to sum to 1
    const sum = raw.reduce((a, b) => a + b, 0);
    return raw.map((v) => v / sum);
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
