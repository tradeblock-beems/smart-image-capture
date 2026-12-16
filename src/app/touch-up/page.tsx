'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';

import { sneakerProfile } from '@/profiles/sneakers';
import { CapturedImage } from '@/core/capture';
import { getCaptures, getTouchUpState, saveTouchUpState } from '@/lib/storage';
import { renderTouchUp, TouchUpRender } from '@/lib/touchUp';

/** Pause on the originals before the touch-up fades in */
const BEFORE_MS = 1000;
/** Crossfade duration */
const FADE_S = 0.8;
/** Give up and continue with originals if renders take longer (SC1) */
const RENDER_TIMEOUT_MS = 6000;

export default function TouchUpPage() {
  const router = useRouter();
  const [captures, setCaptures] = useState<CapturedImage[]>([]);
  const [renders, setRenders] = useState<Record<string, TouchUpRender>>({});
  const [showAfter, setShowAfter] = useState(false);
  const [askChoice, setAskChoice] = useState(false);
  // After the reveal, the user can flip back and forth (preview only)
  const [fadeSeconds, setFadeSeconds] = useState(FADE_S);

  // Load photos and render touch-ups; skip the step when there's nothing to show
  useEffect(() => {
    const stored = getCaptures();
    if (stored.length === 0) {
      router.replace('/');
      return;
    }
    const touchUp = getTouchUpState();
    if (touchUp.choice !== null) {
      router.replace('/review');
      return;
    }
    setCaptures(stored);

    let cancelled = false;
    const continueWithOriginals = () => {
      saveTouchUpState({ ...touchUp, choice: 'off' });
      router.replace('/review');
    };
    const timeout = setTimeout(() => {
      if (!cancelled) continueWithOriginals();
    }, RENDER_TIMEOUT_MS);

    Promise.all(stored.map((c) => renderTouchUp(c)))
      .then((results) => {
        if (cancelled) return;
        clearTimeout(timeout);
        if (!results.some((r) => r.noticeable)) {
          continueWithOriginals();
          return;
        }
        setRenders(Object.fromEntries(stored.map((c, i) => [c.angleId, results[i]])));
      })
      .catch((error) => {
        console.error('Touch-up render failed:', error);
        if (!cancelled) {
          clearTimeout(timeout);
          continueWithOriginals();
        }
      });

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [router]);

  // Once rendered: originals first, then fade in the touch-up, then ask
  const ready = Object.keys(renders).length > 0;
  useEffect(() => {
    if (!ready) return;
    const fade = setTimeout(() => setShowAfter(true), BEFORE_MS);
    const ask = setTimeout(() => setAskChoice(true), BEFORE_MS + FADE_S * 1000);
    return () => {
      clearTimeout(fade);
      clearTimeout(ask);
    };
  }, [ready]);

  const choose = (choice: 'on' | 'off') => {
    saveTouchUpState({ ...getTouchUpState(), choice });
    router.replace('/review');
  };

  // Profile order, like the review grid
  const ordered = sneakerProfile.angles
    .map((angle) => captures.find((c) => c.angleId === angle.id))
    .filter((c): c is CapturedImage => Boolean(c));

  return (
    <main className="min-h-screen bg-background flex flex-col safe-area-top safe-area-bottom p-4">
      <div className="text-center mt-4 mb-4 min-h-[4.5rem]">
        <AnimatePresence mode="wait">
          {askChoice ? (
            <motion.div key="ask" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <h1 className="text-xl font-semibold">Touch up lighting &amp; color?</h1>
              <p className="text-text-secondary text-sm mt-1">
                Adjusts lighting and color only. You can turn it off per photo.
              </p>
            </motion.div>
          ) : (
            <motion.h1 key="working" className="text-xl font-semibold" exit={{ opacity: 0 }}>
              Touching up your photos…
            </motion.h1>
          )}
        </AnimatePresence>
      </div>

      {/* Original / Touch-up toggle, once the reveal has played */}
      {askChoice && (
        <div role="radiogroup" aria-label="Compare photos" className="flex self-center mb-3 p-1 rounded-full bg-surface">
          {([
            ['Original', false],
            ['Touch-up', true],
          ] as const).map(([label, after]) => (
            <button
              key={label}
              role="radio"
              aria-checked={showAfter === after}
              onClick={() => {
                setFadeSeconds(0.25);
                setShowAfter(after);
              }}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                showAfter === after ? 'bg-primary text-white' : 'text-text-secondary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Before → after: originals underneath, touch-ups fade in on top */}
      <div className="grid grid-cols-3 gap-2" aria-label={showAfter ? 'Touched-up photos' : 'Original photos'}>
        {ordered.map((capture) => {
          const render = renders[capture.angleId];
          const angle = sneakerProfile.angles.find((a) => a.id === capture.angleId);
          return (
            <div key={capture.angleId} className="relative aspect-square rounded-lg overflow-hidden bg-surface">
              <Image src={capture.imageDataUrl} alt={angle?.displayName ?? ''} fill className="object-cover" />
              {render && (
                <motion.div
                  className="absolute inset-0"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: showAfter ? 1 : 0 }}
                  transition={{ duration: fadeSeconds }}
                >
                  <Image src={render.dataUrl} alt="" fill className="object-cover" />
                </motion.div>
              )}
            </div>
          );
        })}
      </div>

      {!ready && (
        <div className="flex justify-center mt-6">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      <div className="mt-auto pt-6">
        <AnimatePresence>
          {askChoice && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <button
                onClick={() => choose('on')}
                className="w-full py-4 bg-primary rounded-xl font-semibold text-lg"
              >
                Use touch-ups
              </button>
              <button
                onClick={() => choose('off')}
                className="w-full mt-3 py-3 text-text-secondary font-medium"
              >
                Keep originals
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
