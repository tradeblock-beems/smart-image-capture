'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useCamera as useCameraContext } from './CameraProvider';

interface UseCameraStreamOptions {
  /** Frames per second for the detection loop */
  targetFps?: number;
  /** Callback for each frame */
  onFrame?: (imageData: ImageData) => void;
  /** Whether the stream is active */
  enabled?: boolean;
}

interface UseCameraStreamReturn {
  /** Start the frame capture loop */
  start: () => void;
  /** Stop the frame capture loop */
  stop: () => void;
  /** Whether the loop is running */
  isRunning: boolean;
  /** Current FPS (actual) */
  currentFps: number;
}

/**
 * Hook for continuous frame capture from the camera
 * Runs a detection loop at the specified FPS
 */
export function useCameraStream({
  targetFps = 15,
  onFrame,
  enabled = true,
}: UseCameraStreamOptions = {}): UseCameraStreamReturn {
  const { isReady, captureFrame } = useCameraContext();
  const [isRunning, setIsRunning] = useState(false);
  const [currentFps, setCurrentFps] = useState(0);

  const animationFrameRef = useRef<number>();
  const lastFrameTimeRef = useRef<number>(0);
  const frameCountRef = useRef<number>(0);
  const fpsUpdateTimeRef = useRef<number>(0);
  const onFrameRef = useRef(onFrame);

  // Keep onFrame ref updated
  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  const frameInterval = 1000 / targetFps;

  const loop = useCallback(
    (timestamp: number) => {
      const elapsed = timestamp - lastFrameTimeRef.current;

      if (elapsed >= frameInterval) {
        lastFrameTimeRef.current = timestamp - (elapsed % frameInterval);
        frameCountRef.current++;

        // Capture and process frame
        const imageData = captureFrame();
        if (imageData && onFrameRef.current) {
          onFrameRef.current(imageData);
        }

        // Update FPS counter every second
        if (timestamp - fpsUpdateTimeRef.current >= 1000) {
          setCurrentFps(frameCountRef.current);
          frameCountRef.current = 0;
          fpsUpdateTimeRef.current = timestamp;
        }
      }

      animationFrameRef.current = requestAnimationFrame(loop);
    },
    [captureFrame, frameInterval]
  );

  const start = useCallback(() => {
    if (!isReady || isRunning) return;
    setIsRunning(true);
    lastFrameTimeRef.current = performance.now();
    fpsUpdateTimeRef.current = performance.now();
    animationFrameRef.current = requestAnimationFrame(loop);
  }, [isReady, isRunning, loop]);

  const stop = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    setIsRunning(false);
    setCurrentFps(0);
  }, []);

  // Auto-start/stop based on enabled prop
  useEffect(() => {
    if (enabled && isReady && !isRunning) {
      start();
    } else if (!enabled && isRunning) {
      stop();
    }
  }, [enabled, isReady, isRunning, start, stop]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  return {
    start,
    stop,
    isRunning,
    currentFps,
  };
}

export { useCameraContext as useCamera };
