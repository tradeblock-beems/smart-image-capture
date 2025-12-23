'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import Image from 'next/image';

import { sneakerProfile } from '@/profiles/sneakers';
import { CapturedImage } from '@/core/capture';
import { getCaptures, clearCaptures } from '@/lib/storage';

export default function ReviewPage() {
  const router = useRouter();
  const [captures, setCaptures] = useState<CapturedImage[]>([]);
  const [selectedCapture, setSelectedCapture] = useState<CapturedImage | null>(null);

  // Load captures from storage
  useEffect(() => {
    const storedCaptures = getCaptures();
    if (storedCaptures.length === 0) {
      // No captures, redirect to home
      router.push('/');
      return;
    }
    setCaptures(storedCaptures);
  }, [router]);

  const handleRetake = (angleId: string) => {
    // Store which angle to retake and go back to capture
    sessionStorage.setItem('retakeAngle', angleId);
    router.push('/capture');
  };

  const handleDone = () => {
    router.push('/success');
  };

  const handleStartOver = () => {
    clearCaptures();
    router.push('/');
  };

  const getCaptureForAngle = (angleId: string): CapturedImage | undefined => {
    return captures.find((c) => c.angleId === angleId);
  };

  return (
    <main className="min-h-screen bg-background safe-area-top safe-area-bottom">
      {/* Header */}
      <div className="sticky top-0 bg-background/95 backdrop-blur-sm z-10 p-4 border-b border-surface">
        <div className="flex items-center justify-between">
          <button
            onClick={handleStartOver}
            className="text-text-secondary hover:text-text"
          >
            Start Over
          </button>
          <h1 className="text-lg font-semibold">Review Photos</h1>
          <button
            onClick={handleDone}
            className="text-primary font-semibold"
          >
            Done
          </button>
        </div>
      </div>

      {/* Photo Grid */}
      <div className="p-4">
        <p className="text-text-secondary text-sm mb-4 text-center">
          Tap any photo to retake
        </p>

        <div className="grid grid-cols-2 gap-3">
          {sneakerProfile.angles.map((angle, index) => {
            const capture = getCaptureForAngle(angle.id);
            const isOptional = sneakerProfile.optionalAngles?.includes(angle.id);

            return (
              <motion.button
                key={angle.id}
                onClick={() => capture && setSelectedCapture(capture)}
                aria-label={capture ? `View ${angle.displayName} photo` : `${angle.displayName} photo not captured`}
                className={`
                  relative aspect-square rounded-xl overflow-hidden
                  ${capture ? 'bg-surface' : 'bg-surface/50 border-2 border-dashed border-text-secondary/30'}
                `}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.05 }}
              >
                {capture ? (
                  <>
                    <Image
                      src={capture.imageDataUrl}
                      alt={angle.displayName}
                      fill
                      className="object-cover"
                    />
                    {/* Captured indicator */}
                    <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-success flex items-center justify-center">
                      <svg
                        width={14}
                        height={14}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="white"
                        strokeWidth={3}
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                    {/* Manual capture indicator */}
                    {capture.wasManual && (
                      <div className="absolute top-2 left-2 px-2 py-1 rounded bg-warning/90 text-xs text-black">
                        Manual
                      </div>
                    )}
                  </>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-text-secondary">
                    <span className="text-2xl mb-1">📷</span>
                    <span className="text-xs">
                      {isOptional ? 'Optional' : 'Missing'}
                    </span>
                  </div>
                )}

                {/* Label */}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                  <span className="text-white text-sm font-medium">
                    {angle.displayName}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Summary */}
      <div className="p-4">
        <div className="bg-surface rounded-xl p-4">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-text-secondary">Photos captured</span>
            <span className="text-text">
              {captures.length} / {sneakerProfile.angles.length}
            </span>
          </div>
          <div className="flex justify-between text-sm mb-2">
            <span className="text-text-secondary">Average confidence</span>
            <span className="text-text">
              {captures.length > 0
                ? Math.round(
                    (captures.reduce((sum, c) => sum + c.confidence, 0) /
                      captures.length) *
                      100
                  )
                : 0}
              %
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-text-secondary">Manual captures</span>
            <span className="text-text">
              {captures.filter((c) => c.wasManual).length}
            </span>
          </div>
        </div>
      </div>

      {/* Done Button */}
      <div className="p-4">
        <button
          onClick={handleDone}
          className="w-full py-4 bg-primary rounded-xl font-semibold text-lg"
          aria-label={`Save ${captures.length} photos and continue`}
        >
          Save Photos
        </button>
      </div>

      {/* Full-screen preview modal */}
      {selectedCapture && (
        <motion.div
          className="fixed inset-0 bg-black/95 z-50 flex flex-col"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="flex items-center justify-between p-4 safe-area-top">
            <button
              onClick={() => setSelectedCapture(null)}
              className="text-text-secondary"
              aria-label="Close preview"
            >
              Close
            </button>
            <span className="font-medium">
              {sneakerProfile.angles.find((a) => a.id === selectedCapture.angleId)?.displayName}
            </span>
            <button
              onClick={() => {
                handleRetake(selectedCapture.angleId);
                setSelectedCapture(null);
              }}
              className="text-primary"
              aria-label={`Retake ${sneakerProfile.angles.find((a) => a.id === selectedCapture.angleId)?.displayName} photo`}
            >
              Retake
            </button>
          </div>

          <div className="flex-1 relative">
            <Image
              src={selectedCapture.imageDataUrl}
              alt="Preview"
              fill
              className="object-contain"
            />
          </div>

          <div className="p-4 safe-area-bottom">
            <div className="flex justify-center gap-4 text-sm text-text-secondary">
              <span>
                Confidence: {Math.round(selectedCapture.confidence * 100)}%
              </span>
              {selectedCapture.wasManual && <span>• Manual capture</span>}
            </div>
          </div>
        </motion.div>
      )}
    </main>
  );
}
