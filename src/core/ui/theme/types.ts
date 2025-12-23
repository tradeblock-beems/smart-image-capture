/**
 * Theme Types
 * Defines theming system for the capture UI
 */

/** Complete theme configuration */
export interface CaptureTheme {
  colors: ThemeColors;
  animation: ThemeAnimation;
  typography: ThemeTypography;
}

/** Color tokens */
export interface ThemeColors {
  /** Primary action color */
  primary: string;
  /** Success/captured state */
  success: string;
  /** Warning/medium confidence */
  warning: string;
  /** Detecting/low confidence */
  detecting: string;
  /** Error state */
  error: string;
  /** Main background */
  background: string;
  /** Card/overlay surfaces */
  surface: string;
  /** Primary text */
  text: string;
  /** Secondary/muted text */
  textSecondary: string;
  /** Confidence ring gradient */
  confidenceGradient: {
    low: string;
    mid: string;
    high: string;
  };
}

/** Animation configuration */
export interface ThemeAnimation {
  /** Standard transition duration in ms */
  transitionDuration: number;
  /** Easing function */
  easing: string;
  /** Flash duration in ms */
  flashDuration: number;
  /** Celebration duration in ms */
  celebrationDuration: number;
}

/** Typography settings */
export interface ThemeTypography {
  /** Font family stack */
  fontFamily: string;
  /** Heading sizes */
  heading: {
    large: string;
    medium: string;
    small: string;
  };
  /** Body text sizes */
  body: {
    regular: string;
    small: string;
  };
  /** Instruction text size */
  instruction: string;
}

/** Default theme values */
export const defaultTheme: CaptureTheme = {
  colors: {
    primary: '#4A90D9',
    success: '#34C759',
    warning: '#FFCC00',
    detecting: '#007AFF',
    error: '#FF3B30',
    background: '#000000',
    surface: '#1C1C1E',
    text: '#FFFFFF',
    textSecondary: '#8E8E93',
    confidenceGradient: {
      low: '#007AFF',
      mid: '#FFCC00',
      high: '#34C759',
    },
  },
  animation: {
    transitionDuration: 200,
    easing: 'ease-out',
    flashDuration: 100,
    celebrationDuration: 2000,
  },
  typography: {
    fontFamily: 'system-ui, -apple-system, sans-serif',
    heading: {
      large: '32px',
      medium: '24px',
      small: '20px',
    },
    body: {
      regular: '16px',
      small: '14px',
    },
    instruction: '18px',
  },
};
