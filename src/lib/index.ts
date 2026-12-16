export {
  saveCaptures,
  getCaptures,
  clearCaptures,
  getStoredSession,
  addCapture,
  removeCapture,
  downloadCaptures,
  getNotes,
  saveNotes,
  RUN_NOTE_KEY,
} from './storage';
export type { CaptureNotes } from './storage';

export { buildTestRunZip, measureCaptures, shareOrDownload } from './testRun';
export type { ImageSizes, FinalPhoto } from './testRun';

export {
  formatDate,
  formatDuration,
  clamp,
  lerp,
  hexToRgb,
  interpolateColor,
  debounce,
  throttle,
  isMobile,
  isPWA,
} from './utils';
