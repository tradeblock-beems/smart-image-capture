import { ObjectProfile } from '../types';

/** Sneaker angle class labels - order matches model output */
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
      displayName: 'Top View',
      description: 'Looking down at the shoe from above',
      detection: { type: 'classification', classIndex: 0 },
      guideSvg: '/profiles/sneakers/silhouettes/top-down.svg',
      guideInstructions: 'Hold the shoe flat and point your camera straight down',
    },
    {
      id: 'sole',
      displayName: 'Sole',
      description: 'Bottom of the shoe showing the outsole',
      detection: { type: 'classification', classIndex: 1 },
      guideSvg: '/profiles/sneakers/silhouettes/sole.svg',
      guideInstructions: 'Flip the shoe over to show the bottom',
    },
    {
      id: 'heel',
      displayName: 'Heel',
      description: 'Back of the shoe showing the heel counter',
      detection: { type: 'classification', classIndex: 2 },
      guideSvg: '/profiles/sneakers/silhouettes/heel.svg',
      guideInstructions: 'Position the camera behind the shoe',
    },
    {
      id: 'toe',
      displayName: 'Toe Box',
      description: 'Front of the shoe showing the toe area',
      detection: { type: 'classification', classIndex: 3 },
      guideSvg: '/profiles/sneakers/silhouettes/toe.svg',
      guideInstructions: 'Position the camera in front of the shoe',
    },
    {
      id: 'side-left',
      displayName: 'Left Side',
      description: 'Left side profile of the shoe',
      detection: { type: 'classification', classIndex: 4 },
      guideSvg: '/profiles/sneakers/silhouettes/side-left.svg',
      guideInstructions: 'Show the left side with toe pointing right',
    },
    {
      id: 'side-right',
      displayName: 'Right Side',
      description: 'Right side profile of the shoe',
      detection: { type: 'classification', classIndex: 5 },
      guideSvg: '/profiles/sneakers/silhouettes/side-right.svg',
      guideInstructions: 'Show the right side with toe pointing left',
    },
    {
      id: 'size-tag',
      displayName: 'Size Tag',
      description: 'Inside size label on the tongue or interior',
      detection: { type: 'classification', classIndex: 6 },
      guideSvg: '/profiles/sneakers/silhouettes/size-tag.svg',
      guideInstructions: 'Open the shoe and capture the size tag',
    },
    {
      id: 'box',
      displayName: 'Box',
      description: 'Shoe box with visible label',
      detection: { type: 'classification', classIndex: 7 },
      guideSvg: '/profiles/sneakers/silhouettes/box.svg',
      guideInstructions: 'Capture the shoe box label',
    },
  ],

  model: {
    type: 'tfjs',
    path: '/models/sneaker-angles',
    inputSize: [224, 224],
    labels: [...SNEAKER_ANGLE_LABELS],
  },

  detection: {
    // Lower threshold to accommodate model performance
    // (side angles have ~60% accuracy, but sole/box >85%)
    confidenceThreshold: 0.55,
    minFramesForCapture: 3,
    manualCaptureDelay: 5, // Faster fallback for difficult angles
  },

  captureFlow: 'sequential',

  requiredAngles: [
    'top-down',
    'sole',
    'heel',
    'toe',
    'side-left',
    'side-right',
    'size-tag',
  ],

  optionalAngles: ['box'],

  ui: {
    overlays: {
      'top-down': '/profiles/sneakers/silhouettes/top-down.svg',
      'sole': '/profiles/sneakers/silhouettes/sole.svg',
      'heel': '/profiles/sneakers/silhouettes/heel.svg',
      'toe': '/profiles/sneakers/silhouettes/toe.svg',
      'side-left': '/profiles/sneakers/silhouettes/side-left.svg',
      'side-right': '/profiles/sneakers/silhouettes/side-right.svg',
      'size-tag': '/profiles/sneakers/silhouettes/size-tag.svg',
      'box': '/profiles/sneakers/silhouettes/box.svg',
    },
  },
};
