export interface AppThemeColors {
  isDark: boolean;
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  accent: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  border: string;
  tabBar: string;
  tabBarBorder: string;
  tunnelGradientStart: string;
  tunnelGradientEnd: string;
}

export const lightTheme: AppThemeColors = {
  isDark: false,
  background: '#F3F7FB',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#E9F0F7',
  text: '#0F2238',
  textSecondary: '#3E566E',
  textMuted: '#6A8197',
  primary: '#006E8C', // Getlink / Channel Teal-Blue
  primarySoft: '#DDF2F8',
  primaryText: '#FFFFFF',
  accent: '#F59E0B',
  accentSoft: '#FEF3C7',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  border: '#D6E2EE',
  tabBar: '#FFFFFF',
  tabBarBorder: '#DCE6F1',
  tunnelGradientStart: '#005A78',
  tunnelGradientEnd: '#0A8CA8',
};

export const darkTheme: AppThemeColors = {
  isDark: true,
  background: '#07131F', // Deep Channel Underwater Navy
  surface: '#0F2234',
  surfaceElevated: '#162E45',
  surfaceMuted: '#13283D',
  text: '#F0F6FC',
  textSecondary: '#B5C9DC',
  textMuted: '#7E97B0',
  primary: '#22C1DC', // Glowing tunnel cyan
  primarySoft: '#103A4D',
  primaryText: '#051520',
  accent: '#FBBF24',
  accentSoft: '#3D2E0A',
  success: '#34D399',
  successSoft: '#0D3B2E',
  warning: '#FBBF24',
  warningSoft: '#3F2D0B',
  danger: '#F87171',
  dangerSoft: '#451A1A',
  border: '#1F3B57',
  tabBar: '#0B1A29',
  tabBarBorder: '#1A344D',
  tunnelGradientStart: '#040D16',
  tunnelGradientEnd: '#0D2940',
};
