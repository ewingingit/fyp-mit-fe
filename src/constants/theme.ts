/**
 * Calm, warm clinical palette used across the app.
 * Light is the primary MIT experience; dark mode mirrors the same roles.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#16343A',
    textSecondary: '#5C7478',
    background: '#F6F1E7',
    surface: '#FBF8F2',
    backgroundElement: '#EFE7D9',
    backgroundSelected: '#E4DAC8',
    border: '#DED4C3',
    primary: '#1C5D63',
    primaryText: '#FFFDF8',
    primarySoft: '#D8E8E3',
    sage: '#3F7658',
    sageSoft: '#E1EBDD',
    coral: '#BF5B4B',
    coralSoft: '#F5E2DD',
    tabBar: '#FBF8F2',
    muted: '#8A9A9A',
  },
  dark: {
    text: '#F4EEE4',
    textSecondary: '#A8C0BE',
    background: '#0D2327',
    surface: '#133036',
    backgroundElement: '#1A3B40',
    backgroundSelected: '#21474B',
    border: '#24454A',
    primary: '#7CC5BF',
    primaryText: '#0B2225',
    primarySoft: '#1D464B',
    sage: '#91C4A4',
    sageSoft: '#1F3D34',
    coral: '#F0A08F',
    coralSoft: '#4A2F2B',
    tabBar: '#102A2F',
    muted: '#6F8888',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export type AppTheme = (typeof Colors)[keyof typeof Colors];

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radii = {
  medium: 16,
  large: 22,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
