'use client';

import { motion } from 'framer-motion';
import { clamp } from '@/lib/utils';

interface HoldRingProps {
  /** Hold progress toward auto-capture (0-1) */
  progress: number;
  /** Whole seconds left in the countdown */
  secondsLeft: number;
  /** Ring diameter */
  size?: number;
  /** Ring stroke width */
  strokeWidth?: number;
}

const HOLD_COLOR = '#34C759';

/**
 * Countdown ring shown while the user holds on the target angle.
 * Fills with hold time (dwell progress), never with model confidence (SC2).
 */
export function HoldRing({ progress, secondsLeft, size = 96, strokeWidth = 6 }: HoldRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clamp(progress, 0, 1));

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="transform -rotate-90" aria-hidden="true">
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="rgba(0, 0, 0, 0.35)"
          stroke="rgba(255, 255, 255, 0.25)"
          strokeWidth={strokeWidth}
        />

        {/* Hold progress */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={HOLD_COLOR}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
        />
      </svg>

      {/* Countdown number */}
      <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
        <motion.span
          key={secondsLeft}
          className="text-white text-4xl font-semibold"
          initial={{ scale: 1.3, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.2 }}
        >
          {Math.max(1, secondsLeft)}
        </motion.span>
      </div>
    </div>
  );
}
