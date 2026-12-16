'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import {
  ModelAdapter,
  InferenceResult,
  ClassPrediction,
  ModelStatus,
} from './types';
import { createModelAdapter } from './adapters/TFJSAdapter';

interface UseInferenceOptions {
  /** Model type to use */
  modelType?: 'tfjs' | 'placeholder';
  /** Path to model files (for tfjs) */
  modelPath?: string;
  /** Input size for the model */
  inputSize?: [number, number];
  /** Class labels in order */
  labels: string[];
  /** Whether to use placeholder mode (for development) */
  usePlaceholder?: boolean;
}

interface UseInferenceReturn {
  /** Current loading status */
  status: ModelStatus;
  /** Load the model */
  loadModel: () => Promise<void>;
  /** Run inference on an image, plus optional clockwise-rotated copies */
  predict: (imageData: ImageData, rotations?: Array<90 | 270>) => Promise<InferenceResult | null>;
  /** Dispose of the model */
  dispose: () => void;
}

/**
 * Hook for ML model inference
 */
export function useInference({
  modelType = 'placeholder',
  modelPath = '/models/sneaker-angles',
  inputSize = [224, 224],
  labels,
  usePlaceholder = true,
}: UseInferenceOptions): UseInferenceReturn {
  const [status, setStatus] = useState<ModelStatus>({ status: 'idle' });
  const adapterRef = useRef<ModelAdapter | null>(null);

  // Determine effective model type
  const effectiveType = usePlaceholder ? 'placeholder' : modelType;

  const loadModel = useCallback(async () => {
    if (status.status === 'loading' || status.status === 'ready') {
      return;
    }

    setStatus({ status: 'loading' });

    try {
      // Create adapter
      const adapter = createModelAdapter(effectiveType, {
        inputSize,
        numClasses: labels.length,
      });

      // Load model
      await adapter.load(modelPath);

      adapterRef.current = adapter;
      setStatus({ status: 'ready' });
    } catch (error) {
      setStatus({
        status: 'error',
        error: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }, [effectiveType, inputSize, labels.length, modelPath, status.status]);

  const predict = useCallback(
    async (imageData: ImageData, rotations?: Array<90 | 270>): Promise<InferenceResult | null> => {
      const adapter = adapterRef.current;
      if (!adapter || !adapter.isReady) {
        return null;
      }

      const startTime = performance.now();

      try {
        const probabilitiesByRotation = await adapter.predict(imageData, rotations);
        const probabilities = probabilitiesByRotation[0];

        // Build predictions array
        const predictions: ClassPrediction[] = probabilities.map(
          (confidence, index) => ({
            classIndex: index,
            className: labels[index] || `class_${index}`,
            confidence,
          })
        );

        // Sort by confidence (descending) to find top prediction
        const sortedPredictions = [...predictions].sort(
          (a, b) => b.confidence - a.confidence
        );

        const inferenceTime = performance.now() - startTime;

        return {
          predictions,
          inferenceTime,
          topPrediction: sortedPredictions[0],
          probabilitiesByRotation,
        };
      } catch (error) {
        console.error('Inference error:', error);
        return null;
      }
    },
    [labels]
  );

  const dispose = useCallback(() => {
    if (adapterRef.current) {
      adapterRef.current.dispose();
      adapterRef.current = null;
    }
    setStatus({ status: 'idle' });
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (adapterRef.current) {
        adapterRef.current.dispose();
      }
    };
  }, []);

  return {
    status,
    loadModel,
    predict,
    dispose,
  };
}
