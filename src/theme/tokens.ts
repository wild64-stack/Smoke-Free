import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/** 8-point spacing scale */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
} as const;

export const radius = {
  sm: 10,
  control: 12,
  md: 12,
  card: 18,
  lg: 18,
  hero: 24,
  pill: 999,
} as const;

export const iconSize = {
  sm: 18,
  md: 22,
  lg: 28,
  xl: 36,
} as const;

export const fontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const typography = {
  display: {
    fontFamily: fontFamily.bold,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.6,
  },
  title: {
    fontFamily: fontFamily.bold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.4,
  },
  heading: {
    fontFamily: fontFamily.semibold,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.2,
  },
  metric: {
    fontFamily: fontFamily.bold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
  },
  body: {
    fontFamily: fontFamily.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  label: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  caption: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
  },
} as const satisfies Record<string, TextStyle>;

export const shadows = {
  none: {} as ViewStyle,
  sm: Platform.select<ViewStyle>({
    android: { elevation: 2 },
    ios: {
      shadowColor: '#173D30',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
    },
    default: {},
  }),
  md: Platform.select<ViewStyle>({
    android: { elevation: 4 },
    ios: {
      shadowColor: '#173D30',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.1,
      shadowRadius: 16,
    },
    default: {},
  }),
} as const;

/** Minimum touch target recommended by Android accessibility guidelines. */
export const MIN_TOUCH_TARGET = 48;
