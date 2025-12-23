'use client';

import { motion } from 'framer-motion';
import Image from 'next/image';
import { DEFAULT_CONFIDENCE_THRESHOLD } from '@/lib/utils';

interface GuideOverlayProps {
  /** Path to the silhouette SVG */
  svgPath: string;
  /** Whether detection is active */
  isActive: boolean;
  /** Current confidence level */
  confidence: number;
  /** Size of the overlay */
  size?: number;
}

/**
 * Overlay that shows the target silhouette for the current angle
 * Opacity and glow change based on confidence
 */
export function GuideOverlay({
  svgPath,
  isActive,
  confidence,
  size = 200,
}: GuideOverlayProps) {
  // Calculate opacity based on confidence (more visible at lower confidence)
  const baseOpacity = isActive ? 0.6 : 0.3;
  const confidenceOpacity = Math.max(0.3, 1 - confidence * 0.5);
  const opacity = baseOpacity * confidenceOpacity;

  // Glow effect when confidence is high
  const glowIntensity = confidence > 0.5 ? confidence * 0.8 : 0;

  return (
    <motion.div
      className="relative flex items-center justify-center pointer-events-none"
      style={{ width: size, height: size }}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{
        opacity: 1,
        scale: 1,
      }}
      transition={{ duration: 0.3 }}
    >
      {/* Silhouette image */}
      <motion.div
        className="relative w-full h-full"
        animate={{
          opacity,
          filter: glowIntensity > 0
            ? `drop-shadow(0 0 ${glowIntensity * 20}px rgba(52, 199, 89, ${glowIntensity}))`
            : 'none',
        }}
        transition={{ duration: 0.2 }}
      >
        <Image
          src={svgPath}
          alt="Angle guide"
          fill
          className="object-contain"
          priority
        />
      </motion.div>

      {/* Pulse animation when detecting */}
      {isActive && confidence < DEFAULT_CONFIDENCE_THRESHOLD && (
        <motion.div
          className="absolute inset-0"
          animate={{ opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <div className="w-full h-full border-2 border-white/30 rounded-lg" />
        </motion.div>
      )}
    </motion.div>
  );
}
