'use client';

import { motion, AnimatePresence } from 'framer-motion';

interface CaptureFlashProps {
  /** Whether to show the flash */
  show: boolean;
  /** Duration in milliseconds */
  duration?: number;
}

/**
 * Flash effect that plays when a photo is captured
 */
export function CaptureFlash({ show, duration = 100 }: CaptureFlashProps) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 bg-white pointer-events-none z-40"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.8 }}
          exit={{ opacity: 0 }}
          transition={{ duration: duration / 1000 }}
        />
      )}
    </AnimatePresence>
  );
}
