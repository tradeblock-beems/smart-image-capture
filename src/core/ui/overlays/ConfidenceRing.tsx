'use client';

import { motion } from 'framer-motion';
import { getConfidenceColor, clamp, DEFAULT_CONFIDENCE_THRESHOLD } from '@/lib/utils';

interface ConfidenceRingProps {
  /** Current confidence value (0-1) */
  confidence: number;
  /** Whether the capture is locked (ready to capture) */
  isLocked: boolean;
  /** Size of the ring in pixels */
  size?: number;
  /** Stroke width of the ring */
  strokeWidth?: number;
  /** Whether to show percentage text */
  showPercentage?: boolean;
}

/**
 * Animated confidence ring that shows detection confidence
 * Color interpolates from blue → yellow → green
 */
export function ConfidenceRing({
  confidence,
  isLocked,
  size = 120,
  strokeWidth = 6,
  showPercentage = false,
}: ConfidenceRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = clamp(confidence, 0, 1);
  const strokeDashoffset = circumference * (1 - progress);

  const color = getConfidenceColor(confidence, DEFAULT_CONFIDENCE_THRESHOLD, isLocked);

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        className="transform -rotate-90"
        role="progressbar"
        aria-label={`Confidence level: ${Math.round(confidence * 100)} percent`}
        aria-valuenow={Math.round(confidence * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255, 255, 255, 0.2)"
          strokeWidth={strokeWidth}
        />

        {/* Progress circle */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          style={{
            filter: isLocked ? 'drop-shadow(0 0 8px rgba(52, 199, 89, 0.6))' : undefined,
          }}
        />
      </svg>

      {/* Center content */}
      <div className="absolute inset-0 flex items-center justify-center">
        {isLocked ? (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
          >
            <svg
              width={size * 0.35}
              height={size * 0.35}
              viewBox="0 0 24 24"
              fill="none"
              stroke="#34C759"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </motion.div>
        ) : showPercentage ? (
          <span className="text-white text-lg font-medium">
            {Math.round(confidence * 100)}%
          </span>
        ) : null}
      </div>

      {/* Pulse animation when locked */}
      {isLocked && (
        <motion.div
          className="absolute inset-0 rounded-full border-2"
          style={{ borderColor: color }}
          initial={{ scale: 1, opacity: 0.8 }}
          animate={{ scale: 1.3, opacity: 0 }}
          transition={{ duration: 0.6, repeat: Infinity }}
        />
      )}
    </div>
  );
}
