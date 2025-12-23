'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import Webcam from 'react-webcam';

import { sneakerProfile } from '@/profiles/sneakers';
import { useCaptureSession, CapturedImage, getConfidenceFromState } from '@/core/capture';
import { ConfidenceRing, GuideOverlay, ProgressBar } from '@/core/ui/overlays';
import { CaptureFlash, SuccessAnimation } from '@/core/ui/feedback';
import { useHaptics } from '@/core/hooks';
import { addCapture } from '@/lib/storage';

export default function CapturePage() {
  const router = useRouter();
  const webcamRef = useRef<Webcam>(null);
  const { vibrate } = useHaptics();

  const [showFlash, setShowFlash] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [capturedAngles, setCapturedAngles] = useState<string[]>([]);

  const handleAngleCapture = useCallback(
    (capture: CapturedImage) => {
      setShowFlash(true);
      vibrate('success');
      setTimeout(() => setShowFlash(false), 150);

      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 600);

      setCapturedAngles((prev) => [...prev, capture.angleId]);

      // Save capture to storage
      addCapture(capture, sneakerProfile.id);
    },
    [vibrate]
  );

  const handleSessionComplete = useCallback(() => {
    router.push('/review');
  }, [router]);

  // Capture frame function for the session hook
  const captureFrame = useCallback(() => {
    const webcam = webcamRef.current;
    if (webcam) {
      return webcam.getScreenshot();
    }
    return null;
  }, []);

  const {
    state,
    currentAngle,
    isActive,
    startSession,
    processFrame,
    manualCapture,
    canManualCapture,
    modelStatus,
  } = useCaptureSession({
    profile: sneakerProfile,
    captureFrame,
    onAngleCapture: handleAngleCapture,
    onSessionComplete: handleSessionComplete,
    usePlaceholder: false, // Real MobileNetV3-Small model (v2, 72% accuracy)
  });

  const isManualOnlyMode = state.isManualOnlyMode;

  // Start session on mount
  useEffect(() => {
    if (modelStatus === 'ready') {
      startSession();
    }
  }, [modelStatus, startSession]);

  // Frame processing loop
  useEffect(() => {
    if (!isActive || modelStatus !== 'ready') return;

    let animationFrameId: number;
    let lastProcessTime = 0;
    const frameInterval = 1000 / 15; // 15 FPS

    const processLoop = (timestamp: number) => {
      if (timestamp - lastProcessTime >= frameInterval) {
        lastProcessTime = timestamp;

        const webcam = webcamRef.current;
        if (webcam?.video && webcam.video.readyState === 4) {
          const canvas = document.createElement('canvas');
          canvas.width = webcam.video.videoWidth;
          canvas.height = webcam.video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(webcam.video, 0, 0);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            processFrame(imageData);
          }
        }
      }
      animationFrameId = requestAnimationFrame(processLoop);
    };

    animationFrameId = requestAnimationFrame(processLoop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isActive, modelStatus, processFrame]);

  const confidence = getConfidenceFromState(state.captureState);

  const isLocked = state.captureState.status === 'locked';

  // Loading state
  if (modelStatus === 'loading' || modelStatus === 'idle') {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-text-secondary">Loading capture engine...</p>
        </div>
      </main>
    );
  }

  // Error state
  if (modelStatus === 'error') {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-background p-6">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-error/20 flex items-center justify-center mx-auto mb-4">
            <span className="text-error text-2xl">!</span>
          </div>
          <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
          <p className="text-text-secondary mb-6">
            Unable to load the capture engine.
          </p>
          <button
            onClick={() => router.push('/')}
            className="px-6 py-3 bg-primary rounded-lg"
          >
            Go Back
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="fixed inset-0 bg-background overflow-hidden">
      {/* Camera Feed */}
      <div aria-label="Camera viewfinder for capturing sneaker photos">
        <Webcam
          ref={webcamRef}
          audio={false}
          videoConstraints={{
            facingMode: 'environment',
            width: { ideal: 1280 },
            height: { ideal: 720 },
          }}
          className="absolute inset-0 w-full h-full object-cover"
          screenshotFormat="image/jpeg"
        />
      </div>

      {/* Overlay Layer */}
      <div className="absolute inset-0 flex flex-col">
        {/* Header */}
        <div className="safe-area-top bg-gradient-to-b from-black/60 to-transparent pt-4 pb-8">
          <ProgressBar
            currentIndex={state.currentAngleIndex}
            totalAngles={sneakerProfile.angles.length}
            capturedAngles={capturedAngles}
            angleIds={sneakerProfile.angles.map((a) => a.id)}
          />
        </div>

        {/* Manual-Only Mode Banner */}
        <AnimatePresence>
          {isManualOnlyMode && (
            <motion.div
              className="mx-4 mt-2 px-4 py-3 bg-warning/90 backdrop-blur-sm rounded-lg shadow-lg"
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <p className="text-sm font-medium text-center text-black">
                Auto-detection unavailable - manual capture enabled
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Center Content */}
        <div className="flex-1 flex flex-col items-center justify-center">
          {/* Guide Overlay */}
          <GuideOverlay
            svgPath={currentAngle.guideSvg}
            isActive={isActive}
            confidence={confidence}
            size={200}
          />

          {/* Confidence Ring - Hidden in manual-only mode */}
          {!isManualOnlyMode && (
            <div className="mt-6" role="status" aria-label={`Detection confidence: ${Math.round(confidence * 100)} percent`}>
              <ConfidenceRing
                confidence={confidence}
                isLocked={isLocked}
                size={100}
                showPercentage
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="safe-area-bottom bg-gradient-to-t from-black/80 to-transparent pt-8 pb-6 px-6">
          {/* Angle Name and Instructions */}
          <div className="text-center mb-6">
            <AnimatePresence mode="wait">
              <motion.h2
                key={currentAngle.id}
                className="text-white text-2xl font-semibold mb-2"
                aria-live="polite"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                {currentAngle.displayName}
              </motion.h2>
            </AnimatePresence>
            <p className="text-text-secondary text-sm">
              {currentAngle.guideInstructions}
            </p>
          </div>

          {/* Manual Capture Button */}
          <AnimatePresence>
            {canManualCapture && (
              <motion.button
                onClick={manualCapture}
                aria-label={`Manually capture ${currentAngle.displayName} photo`}
                className="w-full py-4 bg-surface rounded-xl text-white font-medium"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
              >
                Capture Anyway
              </motion.button>
            )}
          </AnimatePresence>

          {/* Timer hint - Hidden in manual-only mode */}
          {!isManualOnlyMode && !canManualCapture && state.secondsOnCurrentAngle > 3 && (
            <motion.p
              className="text-center text-text-secondary text-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              Manual capture in {sneakerProfile.detection.manualCaptureDelay - state.secondsOnCurrentAngle}s
            </motion.p>
          )}
        </div>
      </div>

      {/* Flash Effect */}
      <CaptureFlash show={showFlash} />

      {/* Success Animation */}
      <SuccessAnimation show={showSuccess} />
    </main>
  );
}
