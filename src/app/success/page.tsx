'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';

import { CapturedImage } from '@/core/capture';
import { CelebrationAnimation } from '@/core/ui/feedback';
import { getCaptures, clearCaptures, downloadCaptures, getTouchUpState, isTouchedUp } from '@/lib/storage';
import { renderTouchUp } from '@/lib/touchUp';

export default function SuccessPage() {
  const router = useRouter();
  const [captures, setCaptures] = useState<CapturedImage[]>([]);
  const [showCelebration, setShowCelebration] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    const storedCaptures = getCaptures();
    if (storedCaptures.length === 0) {
      router.push('/');
      return;
    }
    setCaptures(storedCaptures);

    // Hide celebration after 2 seconds
    const timer = setTimeout(() => setShowCelebration(false), 2000);
    return () => clearTimeout(timer);
  }, [router]);

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      // Download the versions the user kept: touched up where it's on
      const touchUp = getTouchUpState();
      const finals = await Promise.all(
        captures.map(async (c) => {
          if (!isTouchedUp(touchUp, c.angleId)) return c;
          try {
            return { ...c, imageDataUrl: (await renderTouchUp(c)).dataUrl };
          } catch {
            return c;
          }
        })
      );
      await downloadCaptures(finals);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleStartNew = () => {
    clearCaptures();
    router.push('/');
  };

  return (
    <main className="min-h-screen bg-background flex flex-col items-center justify-center p-6 safe-area-top safe-area-bottom">
      <CelebrationAnimation show={showCelebration} />

      <motion.div
        className="text-center max-w-md mx-auto"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.3 }}
      >
        {/* Success Icon */}
        <motion.div
          className="w-24 h-24 mx-auto mb-8 rounded-full bg-success/20 flex items-center justify-center"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.5, type: 'spring', stiffness: 200 }}
        >
          <motion.svg
            width={48}
            height={48}
            viewBox="0 0 24 24"
            fill="none"
            stroke="#34C759"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: 0.7, duration: 0.5 }}
          >
            <motion.polyline
              points="20 6 9 17 4 12"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.7, duration: 0.5 }}
            />
          </motion.svg>
        </motion.div>

        {/* Title */}
        <motion.h1
          className="text-3xl font-bold mb-3"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          All Done!
        </motion.h1>

        {/* Summary */}
        <motion.p
          className="text-text-secondary text-lg mb-8"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
        >
          {captures.length} photos captured successfully
        </motion.p>

        {/* Stats */}
        <motion.div
          className="bg-surface rounded-xl p-4 mb-8"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
        >
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-primary">
                {captures.length}
              </div>
              <div className="text-xs text-text-secondary">Photos</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-success">
                {captures.filter((c) => !c.wasManual).length}
              </div>
              <div className="text-xs text-text-secondary">Auto</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-warning">
                {captures.filter((c) => c.wasManual).length}
              </div>
              <div className="text-xs text-text-secondary">Manual</div>
            </div>
          </div>
        </motion.div>

        {/* Actions */}
        <motion.div
          className="space-y-3"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9 }}
        >
          <button
            onClick={handleDownload}
            disabled={isDownloading}
            aria-label={`Download ${captures.length} captured photos`}
            className={`
              w-full py-4 rounded-xl font-semibold text-lg
              ${isDownloading ? 'bg-primary/50' : 'bg-primary hover:bg-primary/90'}
            `}
          >
            {isDownloading ? 'Downloading...' : 'Download Photos'}
          </button>

          <button
            onClick={handleStartNew}
            aria-label="Start a new capture session"
            className="w-full py-4 rounded-xl font-semibold text-lg bg-surface hover:bg-surface/80"
          >
            Start New Session
          </button>
        </motion.div>
      </motion.div>
    </main>
  );
}
