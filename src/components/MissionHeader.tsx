import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useMission } from '@/context/MissionContext';
import { darkTheme, lightTheme } from '@/theme/colors';

export function MissionHeader() {
  const { t } = useTranslation();
  const {
    theme,
    themeAnim,
    language,
    network,
    pendingSyncCount,
    toastMessage,
    demoMode,
    setDemoMode,
    setLanguageManual,
    setThemeMode,
    setSimulatedOffline,
    dismissToast,
  } = useMission();

  const [toastAnim] = useState(() => new Animated.Value(0));
  const tapCountRef = useRef(0);
  const lastTapRef = useRef(0);

  const handleSecretLogoTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current > 2500) {
      tapCountRef.current = 1;
    } else {
      tapCountRef.current += 1;
    }
    lastTapRef.current = now;

    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      void setDemoMode(demoMode === 'simulation' ? 'real_gps' : 'simulation');
    }
  };

  useEffect(() => {
    Animated.spring(toastAnim, {
      toValue: toastMessage ? 1 : 0,
      useNativeDriver: true,
      tension: 80,
      friction: 11,
    }).start();
  }, [toastMessage, toastAnim]);

  const handleToggleLanguage = () => {
    void setLanguageManual(language === 'fr' ? 'en' : 'fr');
  };

  const handleToggleTheme = () => {
    void setThemeMode(theme.isDark ? 'light' : 'dark');
  };

  const handleToggleOfflineSim = () => {
    if (network.connectionTier === 'online') {
      void setSimulatedOffline(true);
    } else {
      void setSimulatedOffline(false);
    }
  };

  const tierColor =
    network.connectionTier === 'online'
      ? theme.success
      : network.connectionTier === 'degraded'
        ? theme.warning
        : theme.danger;

  const tierBg =
    network.connectionTier === 'online'
      ? theme.successSoft
      : network.connectionTier === 'degraded'
        ? theme.warningSoft
        : theme.dangerSoft;

  const tierIcon: keyof typeof Ionicons.glyphMap =
    network.connectionTier === 'online'
      ? 'wifi'
      : network.connectionTier === 'degraded'
        ? 'alert-circle'
        : 'cloud-offline';

  const tierLabel =
    network.connectionTier === 'online'
      ? t('common.online')
      : network.connectionTier === 'degraded'
        ? t('common.degraded')
        : t('common.offline');

  const headerBg = themeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [lightTheme.surface, darkTheme.surface],
  });

  const headerBorder = themeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [lightTheme.border, darkTheme.border],
  });

  return (
    <Animated.View style={[styles.wrapper, { backgroundColor: headerBg, borderBottomColor: headerBorder }]}>
      <View style={styles.topRow}>
        <View style={styles.brandGroup}>
          <Pressable
            onPress={handleSecretLogoTap}
            style={[styles.logoBadge, { backgroundColor: theme.primary }]}
          >
            <Ionicons name="subway" size={18} color={theme.primaryText} />
          </Pressable>
          <View>
            <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
              Getlink • Le Shuttle
            </Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]} numberOfLines={1}>
              {t('common.subtitle')}
            </Text>
          </View>
        </View>

        <View style={styles.controls}>
          <Pressable
            onPress={handleToggleOfflineSim}
            accessibilityRole="button"
            style={[
              styles.pill,
              {
                backgroundColor: tierBg,
                borderColor: tierColor,
              },
            ]}
          >
            <Ionicons name={tierIcon} size={13} color={tierColor} />
            <Text style={[styles.pillText, { color: tierColor }]}>
              {tierLabel}
              {pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ''}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleToggleLanguage}
            accessibilityRole="button"
            style={[styles.iconPill, { backgroundColor: theme.primarySoft }]}
          >
            <Text style={[styles.langText, { color: theme.primary }]}>
              {language.toUpperCase()}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleToggleTheme}
            accessibilityRole="button"
            style={[styles.iconPill, { backgroundColor: theme.surfaceMuted }]}
          >
            <Ionicons
              name={theme.isDark ? 'moon' : 'sunny'}
              size={15}
              color={theme.isDark ? theme.accent : theme.primary}
            />
          </Pressable>
        </View>
      </View>

      {toastMessage ? (
        <Animated.View
          style={[
            styles.toast,
            {
              backgroundColor: theme.primary,
              opacity: toastAnim,
              transform: [
                {
                  translateY: toastAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-8, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Pressable onPress={dismissToast} style={styles.toastInner}>
            <Text style={[styles.toastText, { color: theme.primaryText }]}>{toastMessage}</Text>
            <Ionicons name="close" size={16} color={theme.primaryText} />
          </Pressable>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  logoBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '500',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  iconPill: {
    height: 28,
    minWidth: 32,
    paddingHorizontal: 8,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langText: {
    fontSize: 12,
    fontWeight: '800',
  },
  toast: {
    marginTop: 8,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  toastInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  toastText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
});
