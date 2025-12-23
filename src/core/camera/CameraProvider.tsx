'use client';

import React, {
  createContext,
  useContext,
  useRef,
  useState,
  useCallback,
  useEffect,
  ReactNode,
} from 'react';
import Webcam from 'react-webcam';

interface CameraContextValue {
  /** Reference to the webcam component */
  webcamRef: React.RefObject<Webcam>;
  /** Whether camera is ready for capture */
  isReady: boolean;
  /** Camera permission status */
  permissionStatus: 'prompt' | 'granted' | 'denied' | 'checking';
  /** Error if camera failed */
  error: Error | null;
  /** Capture a frame as ImageData for ML processing */
  captureFrame: () => ImageData | null;
  /** Capture a frame as base64 data URL for storage */
  captureDataUrl: () => string | null;
  /** Request camera permission */
  requestPermission: () => Promise<boolean>;
}

const CameraContext = createContext<CameraContextValue | null>(null);

interface CameraProviderProps {
  children: ReactNode;
  /** Video constraints for the camera */
  videoConstraints?: MediaTrackConstraints;
}

export function CameraProvider({
  children,
  videoConstraints = {
    facingMode: 'environment', // Prefer back camera on mobile
    width: { ideal: 1280 },
    height: { ideal: 720 },
  },
}: CameraProviderProps) {
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<
    'prompt' | 'granted' | 'denied' | 'checking'
  >('checking');
  const [error, setError] = useState<Error | null>(null);

  // Check initial permission status
  useEffect(() => {
    const checkPermission = async () => {
      try {
        if (!navigator.permissions) {
          setPermissionStatus('prompt');
          return;
        }
        const result = await navigator.permissions.query({
          name: 'camera' as PermissionName,
        });
        setPermissionStatus(result.state as 'prompt' | 'granted' | 'denied');

        result.addEventListener('change', () => {
          setPermissionStatus(result.state as 'prompt' | 'granted' | 'denied');
        });
      } catch {
        // Permissions API not supported, assume prompt needed
        setPermissionStatus('prompt');
      }
    };
    checkPermission();
  }, []);

  // Create offscreen canvas for frame capture
  useEffect(() => {
    canvasRef.current = document.createElement('canvas');
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
      });
      // Stop the test stream immediately
      stream.getTracks().forEach((track) => track.stop());
      setPermissionStatus('granted');
      return true;
    } catch (err) {
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError') {
          setPermissionStatus('denied');
        }
        setError(err);
      }
      return false;
    }
  }, [videoConstraints]);

  const handleUserMedia = useCallback(() => {
    setIsReady(true);
    setPermissionStatus('granted');
    setError(null);
  }, []);

  const handleUserMediaError = useCallback((err: string | DOMException) => {
    setIsReady(false);
    const error =
      err instanceof DOMException ? err : new Error(String(err));
    setError(error);
    if (error.name === 'NotAllowedError') {
      setPermissionStatus('denied');
    }
  }, []);

  const captureFrame = useCallback((): ImageData | null => {
    const webcam = webcamRef.current;
    const canvas = canvasRef.current;
    if (!webcam || !canvas) return null;

    const video = webcam.video;
    if (!video || video.readyState !== 4) return null;

    const { videoWidth, videoHeight } = video;
    canvas.width = videoWidth;
    canvas.height = videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0);
    return ctx.getImageData(0, 0, videoWidth, videoHeight);
  }, []);

  const captureDataUrl = useCallback((): string | null => {
    const webcam = webcamRef.current;
    if (!webcam) return null;
    return webcam.getScreenshot();
  }, []);

  const value: CameraContextValue = {
    webcamRef,
    isReady,
    permissionStatus,
    error,
    captureFrame,
    captureDataUrl,
    requestPermission,
  };

  return (
    <CameraContext.Provider value={value}>
      {children}
      {/* Hidden webcam component - positioned absolutely to not affect layout */}
      <div className="fixed inset-0 -z-50 opacity-0 pointer-events-none">
        <Webcam
          ref={webcamRef}
          audio={false}
          videoConstraints={videoConstraints}
          onUserMedia={handleUserMedia}
          onUserMediaError={handleUserMediaError}
          screenshotFormat="image/jpeg"
          screenshotQuality={0.9}
        />
      </div>
    </CameraContext.Provider>
  );
}

export function useCamera(): CameraContextValue {
  const context = useContext(CameraContext);
  if (!context) {
    throw new Error('useCamera must be used within a CameraProvider');
  }
  return context;
}

export { CameraContext };
