'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import Image from 'next/image';

import { sneakerProfile } from '@/profiles/sneakers';
import { CapturedImage } from '@/core/capture';
import {
  getCaptures,
  clearCaptures,
  saveCaptures,
  getNotes,
  saveNotes,
  RUN_NOTE_KEY,
  CaptureNotes,
  getTouchUpState,
  saveTouchUpState,
  isTouchedUp,
  TouchUpState,
} from '@/lib/storage';
import { renderTouchUp, fingerprint, TouchUpRender } from '@/lib/touchUp';
import { rotateDataUrlClockwise } from '@/core/camera';
import { buildTestRunZip, measureCaptures, shareOrDownload, ImageSizes, FinalPhoto } from '@/lib/testRun';

function WandIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8 19 13M15 9h0M17.8 6.2 19 5M3 21l9-9M12.2 6.2 11 5" />
    </svg>
  );
}

export default function ReviewPage() {
  const router = useRouter();
  const [captures, setCaptures] = useState<CapturedImage[]>([]);
  const [selectedCapture, setSelectedCapture] = useState<CapturedImage | null>(null);
  const [notes, setNotes] = useState<CaptureNotes>({});
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [imageSizes, setImageSizes] = useState<ImageSizes>({});
  const [touchUp, setTouchUp] = useState<TouchUpState>({ choice: null, overrides: {} });
  const [renders, setRenders] = useState<Record<string, TouchUpRender>>({});

  // Load captures from storage
  useEffect(() => {
    const storedCaptures = getCaptures();
    if (storedCaptures.length === 0) {
      // No captures, redirect to home
      router.push('/');
      return;
    }
    setCaptures(storedCaptures);
    setNotes(getNotes());
    setTouchUp(getTouchUpState());
  }, [router]);

  // Pre-render every touch-up (cheap, so toggling is instant and the share
  // handler can build the zip synchronously)
  useEffect(() => {
    let cancelled = false;
    captures.forEach((capture) => {
      renderTouchUp(capture)
        .then((render) => {
          if (!cancelled) setRenders((prev) => ({ ...prev, [capture.angleId]: render }));
        })
        .catch((error) => console.error('Touch-up render failed:', error));
    });
    return () => {
      cancelled = true;
    };
  }, [captures]);

  const renderFor = (capture: CapturedImage): TouchUpRender | undefined => {
    const render = renders[capture.angleId];
    return render && render.fingerprint === fingerprint(capture.imageDataUrl) ? render : undefined;
  };
  const rendersPending = captures.some((c) => !renderFor(c));

  /** The version that's shown and saved: touched up when on and rendered */
  const finalUrl = (capture: CapturedImage): string =>
    (isTouchedUp(touchUp, capture.angleId) && renderFor(capture)?.dataUrl) || capture.imageDataUrl;

  const toggleTouchUp = (angleId: string) => {
    const next: TouchUpState = {
      ...touchUp,
      overrides: { ...touchUp.overrides, [angleId]: !isTouchedUp(touchUp, angleId) },
    };
    setTouchUp(next);
    saveTouchUpState(next);
  };

  useEffect(() => {
    let cancelled = false;
    measureCaptures(captures).then((sizes) => {
      if (!cancelled) setImageSizes(sizes);
    });
    return () => {
      cancelled = true;
    };
  }, [captures]);

  const updateNote = (key: string, text: string) => {
    setNotes((prev) => {
      const next = { ...prev, [key]: text };
      saveNotes(next);
      return next;
    });
  };

  // Fix a sideways or upside-down photo (e.g. a size label shot with the phone flipped)
  const handleRotate = async (capture: CapturedImage) => {
    try {
      const rotated = { ...capture, imageDataUrl: await rotateDataUrlClockwise(capture.imageDataUrl) };
      const next = captures.map((c) => (c.angleId === capture.angleId ? rotated : c));
      setCaptures(next);
      setSelectedCapture(rotated);
      saveCaptures(next, sneakerProfile.id);
    } catch (error) {
      console.error('Rotate failed:', error);
    }
  };

  const handleShareRun = async () => {
    setIsExporting(true);
    setExportStatus(null);
    try {
      // No awaits before share(): it must run inside the tap's user activation
      // (touch-ups are pre-rendered; the button is disabled until they are)
      const finals: Record<string, FinalPhoto> = Object.fromEntries(
        captures.map((c) => {
          const on = isTouchedUp(touchUp, c.angleId);
          return [c.angleId, { dataUrl: finalUrl(c), touchedUp: on, params: renderFor(c)?.params }];
        })
      );
      const file = buildTestRunZip(captures, notes, imageSizes, sneakerProfile, finals, touchUp.choice);
      const result = await shareOrDownload(file);
      setExportStatus(
        result === 'shared'
          ? `Shared ${file.name}`
          : result === 'downloaded'
            ? `Downloaded ${file.name}`
            : null
      );
    } catch (error) {
      console.error('Test run export failed:', error);
      setExportStatus('Export failed. Try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleRetake = (angleId: string) => {
    // Store which angle to retake and go back to capture
    sessionStorage.setItem('retakeAngle', angleId);
    router.push('/capture');
  };

  const handleDone = () => {
    router.push('/success');
  };

  const handleStartOver = () => {
    clearCaptures();
    router.push('/');
  };

  const getCaptureForAngle = (angleId: string): CapturedImage | undefined => {
    return captures.find((c) => c.angleId === angleId);
  };

  return (
    <main className="min-h-screen bg-background safe-area-top safe-area-bottom">
      {/* Header */}
      <div className="sticky top-0 bg-background/95 backdrop-blur-sm z-10 p-4 border-b border-surface">
        <div className="flex items-center justify-between">
          <button
            onClick={handleStartOver}
            className="text-text-secondary hover:text-text"
          >
            Start Over
          </button>
          <h1 className="text-lg font-semibold">Review Photos</h1>
          <button
            onClick={handleDone}
            className="text-primary font-semibold"
          >
            Done
          </button>
        </div>
      </div>

      {/* Photo Grid */}
      <div className="p-4">
        <p className="text-text-secondary text-sm mb-4 text-center">
          Tap a photo to add a note or retake
        </p>

        <div className="grid grid-cols-2 gap-3">
          {sneakerProfile.angles.map((angle, index) => {
            const capture = getCaptureForAngle(angle.id);
            const isOptional = sneakerProfile.optionalAngles?.includes(angle.id);

            return (
              <motion.div
                key={angle.id}
                className={`
                  relative aspect-square rounded-xl overflow-hidden
                  ${capture ? 'bg-surface' : 'bg-surface/50 border-2 border-dashed border-text-secondary/30'}
                `}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.05 }}
              >
              <button
                onClick={() => capture && setSelectedCapture(capture)}
                aria-label={capture ? `View ${angle.displayName} photo` : `${angle.displayName} photo not captured`}
                className="absolute inset-0"
              >
                {capture ? (
                  <>
                    <Image
                      src={finalUrl(capture)}
                      alt={angle.displayName}
                      fill
                      className="object-cover"
                    />
                    {/* Note indicator */}
                    {notes[angle.id]?.trim() && (
                      <div className="absolute top-2 right-10 px-2 py-1 rounded bg-black/60 text-xs text-white">
                        Note
                      </div>
                    )}
                    {/* Manual capture indicator */}
                    {capture.wasManual && (
                      <div className="absolute top-2 left-2 px-2 py-1 rounded bg-warning/90 text-xs text-black">
                        Manual
                      </div>
                    )}
                  </>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-text-secondary">
                    <span className="text-2xl mb-1">📷</span>
                    <span className="text-xs">
                      {isOptional ? 'Optional' : 'Missing'}
                    </span>
                  </div>
                )}

                {/* Label */}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2 text-left">
                  <span className="text-white text-sm font-medium">
                    {angle.displayName}
                  </span>
                </div>
              </button>

              {/* Touch-up toggle (sibling of the tile button: no nested buttons) */}
              {capture && (
                <button
                  onClick={() => toggleTouchUp(angle.id)}
                  aria-label={`Touch-up ${isTouchedUp(touchUp, angle.id) ? 'on' : 'off'} for ${angle.displayName}`}
                  aria-pressed={isTouchedUp(touchUp, angle.id)}
                  className={`absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center ${
                    isTouchedUp(touchUp, angle.id) ? 'bg-primary text-white' : 'bg-black/50 text-white/60'
                  }`}
                >
                  <WandIcon />
                </button>
              )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Summary */}
      <div className="p-4">
        <div className="bg-surface rounded-xl p-4">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-text-secondary">Photos captured</span>
            <span className="text-text">
              {captures.length} / {sneakerProfile.angles.length}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-text-secondary">Manual captures</span>
            <span className="text-text">
              {captures.filter((c) => c.wasManual).length}
            </span>
          </div>
        </div>
      </div>

      {/* Test-run notes + export */}
      <div className="p-4">
        <label htmlFor="run-note" className="block text-sm text-text-secondary mb-2">
          Notes on this run
        </label>
        <textarea
          id="run-note"
          value={notes[RUN_NOTE_KEY] ?? ''}
          onChange={(e) => updateNote(RUN_NOTE_KEY, e.target.value)}
          placeholder="Lighting, which shoe, anything that felt off…"
          rows={3}
          className="w-full rounded-xl bg-surface p-3 text-base text-text placeholder:text-text-secondary/60"
        />
        <button
          onClick={handleShareRun}
          disabled={isExporting || captures.length === 0 || rendersPending}
          className="mt-3 w-full py-3 rounded-xl border border-primary text-primary font-semibold disabled:opacity-50"
        >
          {isExporting ? 'Preparing…' : 'Share test run'}
        </button>
        <p className="mt-2 text-xs text-text-secondary text-center" role="status">
          {exportStatus ?? 'Photos + notes as one zip. AirDrop it to your Mac.'}
        </p>
      </div>

      {/* Done Button */}
      <div className="p-4">
        <button
          onClick={handleDone}
          className="w-full py-4 bg-primary rounded-xl font-semibold text-lg"
          aria-label={`Save ${captures.length} photos and continue`}
        >
          Save Photos
        </button>
      </div>

      {/* Full-screen preview modal */}
      {selectedCapture && (
        <motion.div
          className="fixed inset-0 bg-black/95 z-50 flex flex-col"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="flex items-center justify-between p-4 safe-area-top">
            <button
              onClick={() => setSelectedCapture(null)}
              className="text-text-secondary"
              aria-label="Close preview"
            >
              Close
            </button>
            <span className="font-medium">
              {sneakerProfile.angles.find((a) => a.id === selectedCapture.angleId)?.displayName}
            </span>
            <button
              onClick={() => {
                handleRetake(selectedCapture.angleId);
                setSelectedCapture(null);
              }}
              className="text-primary"
              aria-label={`Retake ${sneakerProfile.angles.find((a) => a.id === selectedCapture.angleId)?.displayName} photo`}
            >
              Retake
            </button>
          </div>

          <div className="flex-1 relative">
            <Image
              src={finalUrl(selectedCapture)}
              alt="Preview"
              fill
              className="object-contain"
            />
          </div>

          <div className="p-4 safe-area-bottom">
            <div className="flex items-center justify-between text-sm text-text-secondary mb-3">
              <span>
                {selectedCapture.wasManual ? 'Manual capture' : 'Auto-captured'}
              </span>
              <div className="flex gap-2">
              <button
                onClick={() => toggleTouchUp(selectedCapture.angleId)}
                aria-pressed={isTouchedUp(touchUp, selectedCapture.angleId)}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1 ${
                  isTouchedUp(touchUp, selectedCapture.angleId) ? 'bg-primary text-white' : 'bg-surface text-text'
                }`}
              >
                <WandIcon /> Touch-up {isTouchedUp(touchUp, selectedCapture.angleId) ? 'on' : 'off'}
              </button>
              <button
                onClick={() => handleRotate(selectedCapture)}
                className="px-3 py-1.5 rounded-lg bg-surface text-text"
                aria-label="Rotate photo 90 degrees clockwise"
              >
                Rotate ↻
              </button>
              </div>
            </div>
            <label htmlFor="angle-note" className="sr-only">
              Note on this photo
            </label>
            <textarea
              id="angle-note"
              value={notes[selectedCapture.angleId] ?? ''}
              onChange={(e) => updateNote(selectedCapture.angleId, e.target.value)}
              placeholder="Note on this photo (what happened, what looks off)…"
              rows={3}
              className="w-full rounded-xl bg-surface p-3 text-base text-text placeholder:text-text-secondary/60"
            />
          </div>
        </motion.div>
      )}
    </main>
  );
}
