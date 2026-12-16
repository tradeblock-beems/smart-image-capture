'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import Webcam from 'react-webcam';

import { sneakerProfile } from '@/profiles/sneakers';
import { useCaptureSession, CapturedImage, getHoldProgress } from '@/core/capture';
import { captureVideoRegion, useDeviceRotation, QuarterTurn } from '@/core/camera';
import { HoldRing, GuideOverlay, ProgressBar } from '@/core/ui/overlays';
import { CaptureFlash, SuccessAnimation } from '@/core/ui/feedback';
import { useHaptics } from '@/core/hooks';
import { addCapture, clearCaptures, getTouchUpState } from '@/lib/storage';

export default function CapturePage() {
  const router = useRouter();
  const webcamRef = useRef<Webcam>(null);
  // The capture frame: only what's inside it is classified and saved
  const frameRef = useRef<HTMLDivElement>(null);
  const { vibrate } = useHaptics();
  // Phone rotation from the motion sensor (permission asked on Get Started)
  const { rotationRef, readingRef } = useDeviceRotation();

  // Available cameras (labels need camera permission), for lens diagnostics
  const cameraListRef = useRef('');
  useEffect(() => {
    navigator.mediaDevices
      ?.enumerateDevices()
      .then((devices) => {
        cameraListRef.current = devices
          .filter((d) => d.kind === 'videoinput')
          .map((d) => d.label || 'unlabeled')
          .join(' | ');
      })
      .catch(() => {});
  }, []);

  const [showFlash, setShowFlash] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [capturedAngles, setCapturedAngles] = useState<string[]>([]);

  // A fresh run starts clean so test-run exports never mix runs;
  // a retake (from review) keeps the existing photos and notes
  const runStartHandledRef = useRef(false);
  useEffect(() => {
    if (runStartHandledRef.current) return;
    runStartHandledRef.current = true;
    if (sessionStorage.getItem('retakeAngle')) {
      sessionStorage.removeItem('retakeAngle');
    } else {
      clearCaptures();
    }
  }, []);

  const handleAngleCapture = useCallback(
    (capture: CapturedImage) => {
      setShowFlash(true);
      vibrate('success');
      setTimeout(() => setShowFlash(false), 150);

      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 600);

      setCapturedAngles((prev) => [...prev, capture.angleId]);

      // Save capture to storage, with diagnostics for device tests
      const video = webcamRef.current?.video;
      const track = (video?.srcObject as MediaStream | null)?.getVideoTracks()[0];
      const settings = track?.getSettings() as (MediaTrackSettings & { zoom?: number }) | undefined;
      addCapture(
        {
          ...capture,
          orientationReading: readingRef.current,
          sourceSize: video ? `${video.videoWidth}x${video.videoHeight}` : undefined,
          cameraInfo: track
            ? `${track.label}; ${settings?.width}x${settings?.height}@${settings?.frameRate ?? '?'}fps` +
              `${settings?.zoom !== undefined ? `; zoom ${settings.zoom}` : ''}; cameras: ${cameraListRef.current || 'unknown'}`
            : undefined,
        },
        sneakerProfile.id
      );
    },
    [vibrate, readingRef]
  );

  // First completion asks about touch-up; a retake keeps the earlier choice
  const handleSessionComplete = useCallback(() => {
    router.push(getTouchUpState().choice === null ? '/touch-up' : '/review');
  }, [router]);

  // Grab the camera pixels under the capture frame
  const grabFrameRegion = useCallback((): ImageData | null => {
    const video = webcamRef.current?.video;
    const frame = frameRef.current;
    if (!video || !frame || video.readyState !== 4) return null;
    return captureVideoRegion(video, frame);
  }, []);

  // Manual capture: same region as auto-capture (the hook rotates and encodes it)
  const captureFrame = useCallback(
    () => grabFrameRegion() ?? webcamRef.current?.getScreenshot() ?? null,
    [grabFrameRegion]
  );

  // Straighten photos taken with the phone turned. If the page is landscape it
  // already followed the phone; in portrait (iPhone never goes upside-down
  // portrait) the phone's own rotation is the correction
  const getSaveRotation = useCallback((): QuarterTurn => {
    if (window.matchMedia('(orientation: landscape)').matches) return 0;
    return rotationRef.current ?? 0;
  }, [rotationRef]);

  const {
    state,
    currentAngle,
    isActive,
    startSession,
    processFrame,
    manualCapture,
    canManualCapture,
    canSkip,
    skipAngle,
    cancelHold,
    canAcceptFrame,
    modelStatus,
  } = useCaptureSession({
    profile: sneakerProfile,
    captureFrame,
    getSaveRotation,
    onAngleCapture: handleAngleCapture,
    onSessionComplete: handleSessionComplete,
    usePlaceholder: false, // Real MobileNetV3-Small model (v2); never the placeholder in user paths (SC2)
  });

  const isManualOnlyMode = state.isManualOnlyMode;

  // Start session once the model is ready, or in manual-only mode if it failed to load
  useEffect(() => {
    if (modelStatus === 'ready' || modelStatus === 'error') {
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

        // Grab only when the frame will be used (fewer canvas reads)
        if (canAcceptFrame()) {
          const imageData = grabFrameRegion();
          if (imageData) {
            processFrame(imageData);
          }
        }
      }
      animationFrameId = requestAnimationFrame(processLoop);
    };

    animationFrameId = requestAnimationFrame(processLoop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isActive, modelStatus, processFrame, grabFrameRegion, canAcceptFrame]);

  // Rotating the phone mid-countdown cancels the hold; the user re-frames first
  useEffect(() => {
    const landscape = window.matchMedia('(orientation: landscape)');
    const onChange = () => cancelHold();
    landscape.addEventListener('change', onChange);
    return () => landscape.removeEventListener('change', onChange);
  }, [cancelHold]);

  const isHolding = state.captureState.status === 'locked';

  // Smooth countdown clock while holding (same clock as the hook's frame timestamps)
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!isHolding) return;
    let id: number;
    const tick = () => {
      setNow(performance.now());
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [isHolding]);

  const hold = getHoldProgress(state.captureState, now, sneakerProfile);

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

  return (
    <main className="fixed inset-0 bg-background overflow-hidden">
      {/* Camera Feed */}
      <div aria-label="Camera viewfinder for capturing sneaker photos">
        <Webcam
          ref={webcamRef}
          audio={false}
          videoConstraints={{
            facingMode: 'environment',
            // Higher capture resolution: saved photos are cropped to the capture frame
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          }}
          className="absolute inset-0 w-full h-full object-cover"
          screenshotFormat="image/jpeg"
        />
      </div>

      {/* Overlay Layer: portrait stacks header / frame / footer; landscape keeps the
          camera full-width with floating pills beside the frame */}
      <div className="absolute inset-0 grid grid-rows-[auto_minmax(0,1fr)_auto] landscape:block">
        {/* Header: progress + manual-only banner (landscape: top-left pills) */}
        <div className="safe-area-top bg-gradient-to-b from-black/60 to-transparent pt-4 pb-8 landscape:absolute landscape:left-3 landscape:top-3 landscape:z-10 landscape:w-52 landscape:bg-none landscape:p-0">
          <div className="landscape:rounded-2xl landscape:bg-black/50 landscape:backdrop-blur-sm">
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
                className="mx-4 mt-2 px-4 py-3 bg-warning/90 backdrop-blur-sm rounded-lg shadow-lg landscape:mx-0 landscape:rounded-2xl landscape:px-3 landscape:py-2"
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <p className="text-sm font-medium text-center text-black">
                  <span className="landscape:hidden">Auto-detection unavailable - manual capture enabled</span>
                  <span className="hidden landscape:inline">Manual capture only</span>
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Center Content */}
        <div className="flex flex-col items-center justify-center min-h-0 landscape:absolute landscape:inset-0">
          {/* Capture frame: what's inside is what gets classified and saved */}
          <GuideOverlay
            ref={frameRef}
            svgPath={currentAngle.guideSvg}
            isActive={isActive}
            isHolding={isHolding && !isManualOnlyMode}
            // Landscape: height-limited (svh fits with Safari's toolbar), gutters fit the pills
            className="aspect-square w-[min(88vw,56vh)] landscape:w-[min(90svh,calc(100vw_-_27.5rem))]"
          >
            {hold && !isManualOnlyMode && (
              <div className="flex flex-col items-center">
                <HoldRing progress={hold.progress} secondsLeft={hold.secondsLeft} />
                <p className="hidden landscape:block mt-2 text-white text-base font-medium" aria-hidden="true">
                  Hold steady
                </p>
              </div>
            )}
          </GuideOverlay>

          {/* Hold status - hidden in manual-only mode */}
          {!isManualOnlyMode && (
            <div className="mt-3 h-6 landscape:mt-0 landscape:h-0" role="status">
              <p className="text-white text-base font-medium text-center landscape:hidden" aria-hidden="true">
                {isHolding ? 'Hold steady' : ''}
              </p>
              <span className="sr-only">
                {isHolding
                  ? `${currentAngle.displayName} found. Hold steady to capture`
                  : `Looking for ${currentAngle.displayName}`}
              </span>
            </div>
          )}
        </div>

        {/* Footer (landscape: its two groups float on their own) */}
        <div className="safe-area-bottom bg-gradient-to-t from-black/80 to-transparent pt-8 pb-6 px-6 landscape:contents">
          {/* Angle Name and Instructions (landscape: bottom-left pill) */}
          <div className="text-center mb-6 landscape:absolute landscape:left-3 landscape:bottom-3 landscape:z-10 landscape:w-52 landscape:mb-0 landscape:rounded-2xl landscape:bg-black/50 landscape:backdrop-blur-sm landscape:p-3 landscape:text-left">
            <AnimatePresence mode="wait">
              <motion.h2
                key={currentAngle.id}
                className="text-white text-2xl font-semibold mb-2 landscape:text-lg landscape:mb-1"
                aria-live="polite"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                {currentAngle.displayName}
              </motion.h2>
            </AnimatePresence>
            <p className="text-text-secondary text-sm landscape:text-xs landscape:text-white/80">
              {currentAngle.guideInstructions}
            </p>
          </div>

          {/* Actions (landscape: right-edge stack) */}
          <div className="landscape:absolute landscape:right-3 landscape:top-1/2 landscape:-translate-y-1/2 landscape:z-10 landscape:w-52">
            {/* Manual Capture Button */}
            <AnimatePresence>
              {canManualCapture && (
                <motion.button
                  onClick={manualCapture}
                  aria-label={`Manually capture ${currentAngle.displayName} photo`}
                  className="w-full py-4 bg-surface rounded-xl text-white font-medium landscape:bg-black/60 landscape:backdrop-blur-sm landscape:rounded-2xl"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 20 }}
                >
                  Capture Anyway
                </motion.button>
              )}
            </AnimatePresence>

            {/* Skip - optional angles only (e.g. no box at hand) */}
            {canSkip && (
              <button
                onClick={skipAngle}
                aria-label={`Skip ${currentAngle.displayName}`}
                className="w-full mt-3 py-3 text-text-secondary font-medium landscape:rounded-2xl landscape:bg-black/50 landscape:text-white landscape:backdrop-blur-sm"
              >
                Skip
              </button>
            )}

            {/* Timer hint - Hidden in manual-only mode */}
            {!isManualOnlyMode && !canManualCapture && state.secondsOnCurrentAngle > 3 && (
              <motion.p
                className="text-center text-text-secondary text-sm landscape:rounded-2xl landscape:bg-black/50 landscape:py-2 landscape:text-white"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                Manual capture in {sneakerProfile.detection.manualCaptureDelay - state.secondsOnCurrentAngle}s
              </motion.p>
            )}
          </div>
        </div>
      </div>

      {/* Flash Effect */}
      <CaptureFlash show={showFlash} />

      {/* Success Animation */}
      <SuccessAnimation show={showSuccess} />
    </main>
  );
}
