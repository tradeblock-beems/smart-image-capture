'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { requestMotionPermission } from '@/core/camera';

export default function LandingPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const handleGetStarted = useCallback(async () => {
    setIsLoading(true);
    setPermissionDenied(false);

    // Motion access (iOS prompt) must be requested synchronously in the tap,
    // before any await; denial just means no auto-rotate
    void requestMotionPermission();

    try {
      // Request camera permission
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });

      // Stop the stream immediately after permission is granted
      stream.getTracks().forEach((track) => track.stop());

      // Navigate to capture page
      router.push('/capture');
    } catch (error) {
      console.error('Camera permission error:', error);
      setPermissionDenied(true);
      setIsLoading(false);
    }
  }, [router]);

  return (
    <main role="main" className="min-h-screen flex flex-col items-center justify-center p-6 safe-area-top safe-area-bottom">
      <motion.div
        className="text-center max-w-md mx-auto"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Icon */}
        <motion.div
          className="w-20 h-20 mx-auto mb-8 rounded-2xl bg-primary/20 flex items-center justify-center"
          initial={{ scale: 0.8 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: 'spring' }}
        >
          <svg
            width={40}
            height={40}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-primary"
          >
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
        </motion.div>

        {/* Title */}
        <motion.h1
          className="text-3xl font-bold mb-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          Capture Your Sneakers
        </motion.h1>

        {/* Subtitle */}
        <motion.p
          className="text-text-secondary text-lg mb-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
        >
          Take perfect photos from every angle with AI guidance
        </motion.p>

        {/* Features */}
        <motion.ul
          className="text-left space-y-3 mb-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          {[
            { icon: '✨', text: 'AI-powered angle detection' },
            { icon: '📸', text: '7 essential photos + 2 optional box shots' },
            { icon: '⚡', text: 'Auto-capture when aligned' },
          ].map((feature, index) => (
            <li
              key={index}
              className="flex items-center gap-3 text-text-secondary"
            >
              <span className="text-xl">{feature.icon}</span>
              <span>{feature.text}</span>
            </li>
          ))}
        </motion.ul>

        {/* CTA Button */}
        <motion.button
          onClick={handleGetStarted}
          disabled={isLoading}
          aria-label={isLoading ? "Requesting camera access" : "Get started with camera capture"}
          className={`
            w-full py-4 px-8 rounded-xl font-semibold text-lg
            transition-all duration-200
            ${isLoading
              ? 'bg-primary/50 cursor-not-allowed'
              : 'bg-primary hover:bg-primary/90 active:scale-[0.98]'
            }
          `}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          whileTap={{ scale: 0.98 }}
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <svg
                className="animate-spin h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Requesting Access...
            </span>
          ) : (
            'Get Started'
          )}
        </motion.button>

        {/* Permission denied state */}
        {permissionDenied && (
          <motion.div
            className="mt-6 p-4 rounded-lg bg-error/10 border border-error/20"
            role="alert"
            aria-live="polite"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <p className="text-error text-sm">
              Camera access is required to capture photos. Please enable camera
              access in your browser settings and try again.
            </p>
          </motion.div>
        )}
      </motion.div>
    </main>
  );
}
