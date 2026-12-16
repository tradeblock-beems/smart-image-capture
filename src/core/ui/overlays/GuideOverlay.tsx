'use client';

import { forwardRef, ReactNode } from 'react';
import { motion } from 'framer-motion';
import Image from 'next/image';

interface GuideOverlayProps {
  /** Path to the silhouette SVG */
  svgPath: string;
  /** Whether detection is active */
  isActive: boolean;
  /** Whether the user is holding on target (countdown running) */
  isHolding: boolean;
  /** Content centered in the frame (e.g. the hold countdown) */
  children?: ReactNode;
  /** Sizing classes/styles for the frame; the frame is the capture area */
  className?: string;
  style?: React.CSSProperties;
}

const CORNER = 'absolute w-10 h-10 border-[3px] transition-colors duration-200';

/**
 * Capture frame: what's inside this box is exactly what gets classified and saved.
 * Shows the target silhouette faintly; corners turn green while holding.
 */
export const GuideOverlay = forwardRef<HTMLDivElement, GuideOverlayProps>(function GuideOverlay(
  { svgPath, isActive, isHolding, children, className, style },
  ref
) {
  const cornerColor = isHolding ? 'border-success' : 'border-white/90';

  return (
    <div
      ref={ref}
      className={`relative pointer-events-none ${className ?? ''}`}
      style={style}
      aria-hidden="true"
    >
      {/* Silhouette hint, kept faint so the real shoe reads clearly */}
      <motion.div
        className="absolute inset-[6%]"
        animate={{ opacity: isHolding ? 0.15 : isActive ? 0.35 : 0.2 }}
        transition={{ duration: 0.2 }}
      >
        <Image src={svgPath} alt="" fill className="object-contain" priority />
      </motion.div>

      {/* Frame outline */}
      <div
        className={`absolute inset-0 rounded-2xl border transition-colors duration-200 ${
          isHolding ? 'border-success/70' : 'border-white/25'
        }`}
      />

      {/* Corner brackets */}
      <div className={`${CORNER} ${cornerColor} top-0 left-0 border-r-0 border-b-0 rounded-tl-2xl`} />
      <div className={`${CORNER} ${cornerColor} top-0 right-0 border-l-0 border-b-0 rounded-tr-2xl`} />
      <div className={`${CORNER} ${cornerColor} bottom-0 left-0 border-r-0 border-t-0 rounded-bl-2xl`} />
      <div className={`${CORNER} ${cornerColor} bottom-0 right-0 border-l-0 border-t-0 rounded-br-2xl`} />

      {children && (
        <div className="absolute inset-0 flex items-center justify-center">{children}</div>
      )}
    </div>
  );
});
