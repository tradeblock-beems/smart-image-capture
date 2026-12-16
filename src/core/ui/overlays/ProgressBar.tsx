'use client';

import { motion } from 'framer-motion';

interface ProgressBarProps {
  /** Current angle index (0-based) */
  currentIndex: number;
  /** Total number of angles */
  totalAngles: number;
  /** IDs of angles that have been captured */
  capturedAngles: string[];
  /** All angle IDs in order */
  angleIds: string[];
  /** Optional angle to highlight */
  highlightAngle?: string;
}

/**
 * Progress bar showing capture status for all angles
 */
export function ProgressBar({
  currentIndex,
  totalAngles,
  capturedAngles,
  angleIds,
  highlightAngle,
}: ProgressBarProps) {
  return (
    <div
      className="flex items-center gap-2 px-4 py-2"
      role="progressbar"
      aria-label={`Capture progress: Step ${currentIndex + 1} of ${totalAngles}`}
      aria-valuenow={currentIndex + 1}
      aria-valuemin={1}
      aria-valuemax={totalAngles}
    >
      <span className="text-white text-sm font-medium min-w-[48px]">
        {currentIndex + 1} of {totalAngles}
      </span>

      <div className="flex gap-1.5 flex-1 justify-center" aria-hidden="true">
        {angleIds.map((angleId, index) => {
          const isCaptured = capturedAngles.includes(angleId);
          const isCurrent = index === currentIndex;
          const isHighlighted = angleId === highlightAngle;

          return (
            <motion.div
              key={angleId}
              className={`
                h-2 rounded-full transition-all duration-200
                ${isCaptured ? 'bg-success' : isCurrent ? 'bg-primary' : 'bg-white/30'}
                ${isHighlighted ? 'ring-2 ring-white ring-offset-2 ring-offset-black' : ''}
              `}
              style={{ width: `${100 / totalAngles}%`, maxWidth: 24 }}
              initial={false}
              animate={{
                scale: isCurrent ? 1.2 : 1,
              }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            />
          );
        })}
      </div>

      {/* Captured count */}
      <span className="text-text-secondary text-sm min-w-[48px] text-right landscape:hidden">
        {capturedAngles.length}/{totalAngles}
      </span>
    </div>
  );
}

interface AngleIndicatorProps {
  /** Display name of the angle */
  angleName: string;
  /** Current angle index */
  currentIndex: number;
  /** Total angles */
  total: number;
}

/**
 * Simple text indicator showing current angle
 */
export function AngleIndicator({
  angleName,
  currentIndex,
  total,
}: AngleIndicatorProps) {
  return (
    <div className="text-center">
      <motion.h2
        key={angleName}
        className="text-white text-xl font-semibold"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.2 }}
      >
        {angleName}
      </motion.h2>
      <p className="text-text-secondary text-sm mt-1">
        Step {currentIndex + 1} of {total}
      </p>
    </div>
  );
}
