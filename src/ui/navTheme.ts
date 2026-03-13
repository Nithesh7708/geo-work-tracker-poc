import {DefaultTheme, type Theme} from '@react-navigation/native';

export const colors = {
  bg: '#0b1220',
  card: '#0f172a',
  border: '#1f2a44',
  text: '#e5e7eb',
  muted: '#94a3b8',
  primary: '#60a5fa',
  danger: '#ef4444',
};

export const navTheme: Theme = {
  ...DefaultTheme,
  dark: true,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.bg,
    card: colors.card,
    text: colors.text,
    border: colors.border,
    notification: colors.primary,
  },
};
