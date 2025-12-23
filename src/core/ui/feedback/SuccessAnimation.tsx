'use client';

import { motion, AnimatePresence } from 'framer-motion';

interface SuccessAnimationProps {
  /** Whether to show the animation */
  show: boolean;
  /** Optional callback when animation completes */
  onComplete?: () => void;
}

/**
 * Success animation with checkmark and sparkle effect
 */
export function SuccessAnimation({ show, onComplete }: SuccessAnimationProps) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 flex items-center justify-center pointer-events-none z-50"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onAnimationComplete={onComplete}
        >
          {/* Checkmark circle */}
          <motion.div
            className="relative"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 20 }}
          >
            <div className="w-24 h-24 rounded-full bg-success flex items-center justify-center">
              <motion.svg
                width={48}
                height={48}
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.4, delay: 0.1 }}
              >
                <motion.polyline
                  points="20 6 9 17 4 12"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.4, delay: 0.1 }}
                />
              </motion.svg>
            </div>

            {/* Sparkles */}
            {[...Array(6)].map((_, i) => (
              <motion.div
                key={i}
                className="absolute w-2 h-2 rounded-full bg-success"
                style={{
                  left: '50%',
                  top: '50%',
                }}
                initial={{ scale: 0, x: '-50%', y: '-50%' }}
                animate={{
                  scale: [0, 1, 0],
                  x: ['-50%', `${Math.cos((i * 60 * Math.PI) / 180) * 60 - 4}px`],
                  y: ['-50%', `${Math.sin((i * 60 * Math.PI) / 180) * 60 - 4}px`],
                }}
                transition={{
                  duration: 0.5,
                  delay: 0.2 + i * 0.05,
                  ease: 'easeOut',
                }}
              />
            ))}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface CelebrationAnimationProps {
  /** Whether to show the animation */
  show: boolean;
}

/**
 * Celebration animation for session completion
 */
export function CelebrationAnimation({ show }: CelebrationAnimationProps) {
  // Generate confetti pieces with stable values for SSR
  const confetti = Array.from({ length: 30 }).map((_, i) => ({
    id: i,
    x: (i * 3.33) % 100, // Deterministic spread
    delay: (i % 10) * 0.05,
    duration: 1 + (i % 3) * 0.5,
    color: ['#34C759', '#4A90D9', '#FFCC00', '#FF3B30', '#AF52DE'][i % 5],
    rotation: (i * 36) % 360,
  }));

  // Use a safe fallback for SSR
  const targetY = typeof window !== 'undefined' ? window.innerHeight + 50 : 800;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 pointer-events-none z-50 overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {confetti.map((piece) => (
            <motion.div
              key={piece.id}
              className="absolute w-3 h-3 rounded-sm"
              style={{
                backgroundColor: piece.color,
                left: `${piece.x}%`,
                top: -20,
              }}
              initial={{ y: 0, rotate: 0, opacity: 1 }}
              animate={{
                y: targetY,
                rotate: piece.rotation + 360,
                opacity: [1, 1, 0],
              }}
              transition={{
                duration: piece.duration,
                delay: piece.delay,
                ease: 'easeIn',
              }}
            />
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
