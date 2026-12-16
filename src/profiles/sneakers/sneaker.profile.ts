import { ObjectProfile } from '../types';

/**
 * Model class labels - order matches model output. These are the model's names
 * (not the capture steps' ids); don't rename them, labels.json depends on it.
 */
export const SNEAKER_ANGLE_LABELS = [
  'top-down',
  'sole',
  'heel',
  'toe',
  'side-left',
  'side-right',
  'size-tag',
  'box',
] as const;

export type SneakerAngle = typeof SNEAKER_ANGLE_LABELS[number];

/** Sneaker Object Profile */
export const sneakerProfile: ObjectProfile = {
  id: 'sneakers',
  displayName: 'Sneakers',

  angles: [
    {
      id: 'top-down',
      displayName: 'Top down',
      description: 'Both shoes from above, toes pointing up',
      detection: { type: 'classification', classIndices: [0] },
      guideSvg: '/profiles/sneakers/silhouettes/top-down.svg',
      guideInstructions: 'Both shoes side by side, toes pointing up. Camera straight down.',
    },
    {
      id: 'sole',
      displayName: 'Sole (Bottoms)',
      description: 'Both outsoles, toes pointing down',
      detection: { type: 'classification', classIndices: [1] },
      guideSvg: '/profiles/sneakers/silhouettes/sole.svg',
      guideInstructions: 'Flip both shoes over, toes pointing down. Camera straight down.',
    },
    {
      id: 'heel',
      displayName: 'Heel (Back)',
      description: 'Both heels side by side',
      detection: { type: 'classification', classIndices: [2] },
      guideSvg: '/profiles/sneakers/silhouettes/heel.svg',
      guideInstructions: 'Both heels side by side. Camera level with the heels.',
    },
    {
      id: 'toe',
      displayName: 'Toe box (Front)',
      description: 'Both toe boxes side by side',
      detection: {
        type: 'classification',
        classIndices: [3],
        // Toe training images were largely fed sideways (EXIF ignored), so the
        // model scores upright toe boxes low; also classify rotated copies
        testRotations: [90, 270],
      },
      guideSvg: '/profiles/sneakers/silhouettes/toe.svg',
      guideInstructions: 'Both toes side by side. Camera level with the toes.',
    },
    {
      id: 'outer-sides',
      displayName: 'Outer sides',
      description: 'Both shoes on their sides, soles touching, outer sides up',
      detection: {
        type: 'classification',
        // The model can't tell inner from outer sides apart; accept any side view
        classIndices: [4, 5],
      },
      guideSvg: '/profiles/sneakers/silhouettes/outer-sides.svg',
      guideInstructions: 'Lay both shoes on their sides, soles touching, outer sides up, toes up. Camera straight down.',
    },
    {
      id: 'inner-sides',
      displayName: 'Inner sides',
      description: 'Both shoes on their sides, soles touching, inner sides up',
      detection: {
        type: 'classification',
        // Same classes as outer sides: re-arm keeps it from re-capturing that photo
        classIndices: [4, 5],
      },
      guideSvg: '/profiles/sneakers/silhouettes/inner-sides.svg',
      guideInstructions: 'Lay both shoes on their sides, soles touching, inner sides up, toes up. Camera straight down.',
    },
    {
      id: 'size-tag',
      displayName: 'Size label',
      description: 'Size label inside the shoe',
      detection: {
        type: 'classification',
        classIndices: [6],
        // Stricter bar: the countdown started on shoe interiors without the label in view
        confidenceThreshold: 0.8,
      },
      guideSvg: '/profiles/sneakers/silhouettes/size-tag.svg',
      guideInstructions: 'Point the camera at the size label inside the shoe.',
    },
    {
      id: 'box-front',
      displayName: 'Shoe box front',
      description: 'The end of the shoe box with the label',
      detection: { type: 'classification', classIndices: [7] },
      guideSvg: '/profiles/sneakers/silhouettes/box-front.svg',
      guideInstructions: 'The end of the box with the label.',
    },
    {
      id: 'box-back',
      displayName: 'Shoe box back',
      description: 'The opposite end of the shoe box',
      detection: { type: 'classification', classIndices: [7] },
      guideSvg: '/profiles/sneakers/silhouettes/box-back.svg',
      guideInstructions: 'The opposite end of the box.',
    },
  ],

  model: {
    type: 'tfjs',
    path: '/models/sneaker-angles',
    inputSize: [224, 224],
    labels: [...SNEAKER_ANGLE_LABELS],
  },

  detection: {
    // Default score bar; angles can override it (see size-tag).
    // Offline evidence: specs/feat-recognition-tuning-round1.md
    confidenceThreshold: 0.55,
    minFramesForCapture: 3,
    holdDuration: 3, // Countdown so users can finish framing before capture
    manualCaptureDelay: 5, // Faster fallback for difficult angles
  },

  captureFlow: 'sequential',

  requiredAngles: [
    'top-down',
    'sole',
    'heel',
    'toe',
    'outer-sides',
    'inner-sides',
    'size-tag',
  ],

  optionalAngles: ['box-front', 'box-back'],

  ui: {
    overlays: {
      'top-down': '/profiles/sneakers/silhouettes/top-down.svg',
      'sole': '/profiles/sneakers/silhouettes/sole.svg',
      'heel': '/profiles/sneakers/silhouettes/heel.svg',
      'toe': '/profiles/sneakers/silhouettes/toe.svg',
      'outer-sides': '/profiles/sneakers/silhouettes/outer-sides.svg',
      'inner-sides': '/profiles/sneakers/silhouettes/inner-sides.svg',
      'size-tag': '/profiles/sneakers/silhouettes/size-tag.svg',
      'box-front': '/profiles/sneakers/silhouettes/box-front.svg',
      'box-back': '/profiles/sneakers/silhouettes/box-back.svg',
    },
  },
};
