import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UnderwaterWaveOverlay } from '@/components/UnderwaterWaveOverlay';
import { useMission } from '@/context/MissionContext';
import { darkTheme, lightTheme } from '@/theme/colors';

export function GlobalSimulationStage({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const {
    theme,
    themeAnim,
    languageAnim,
    isTurbulenceActive,
    activeBannerEvent,
    dismissBannerEvent,
  } = useMission();

  const [bannerSlide] = useState(() => new Animated.Value(-120));
  const [bannerOpacity] = useState(() => new Animated.Value(0));
  const [bannerProgress] = useState(() => new Animated.Value(1));
  const [pulseScale] = useState(() => new Animated.Value(1));
  const [gentleShakeX] = useState(() => new Animated.Value(0));
  const [gentleShakeY] = useState(() => new Animated.Value(0));

  // Subtle gentle tremor paired with the full-screen underwater wave overlay
  useEffect(() => {
    if (!isTurbulenceActive) {
      Animated.parallel([
        Animated.spring(gentleShakeX, { toValue: 0, useNativeDriver: true, tension: 110, friction: 12 }),
        Animated.spring(gentleShakeY, { toValue: 0, useNativeDriver: true, tension: 110, friction: 12 }),
      ]).start();
      return;
    }

    const tremor = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(gentleShakeX, { toValue: -3, duration: 95, useNativeDriver: true }),
          Animated.timing(gentleShakeY, { toValue: 2, duration: 95, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(gentleShakeX, { toValue: 3, duration: 95, useNativeDriver: true }),
          Animated.timing(gentleShakeY, { toValue: -2, duration: 95, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(gentleShakeX, { toValue: -2, duration: 95, useNativeDriver: true }),
          Animated.timing(gentleShakeY, { toValue: -1.5, duration: 95, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(gentleShakeX, { toValue: 2, duration: 95, useNativeDriver: true }),
          Animated.timing(gentleShakeY, { toValue: 1.5, duration: 95, useNativeDriver: true }),
        ]),
      ])
    );
    tremor.start();
    return () => tremor.stop();
  }, [isTurbulenceActive, gentleShakeX, gentleShakeY]);

  // Global animated notification banner for crossing events
  useEffect(() => {
    if (!activeBannerEvent) {
      Animated.parallel([
        Animated.timing(bannerSlide, {
          toValue: -120,
          duration: 240,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(bannerOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
      return;
    }

    bannerProgress.setValue(1);
    Animated.parallel([
      Animated.spring(bannerSlide, {
        toValue: 0,
        tension: 75,
        friction: 11,
        useNativeDriver: true,
      }),
      Animated.timing(bannerOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();

    Animated.timing(bannerProgress, {
      toValue: 0,
      duration: activeBannerEvent.durationMs,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start();

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseScale, { toValue: 1.12, duration: 420, useNativeDriver: true }),
        Animated.timing(pulseScale, { toValue: 1, duration: 420, useNativeDriver: true }),
      ])
    );
    pulseLoop.start();

    return () => {
      pulseLoop.stop();
    };
  }, [activeBannerEvent, bannerSlide, bannerOpacity, bannerProgress, pulseScale]);

  const animatedBackground = themeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [lightTheme.background, darkTheme.background],
  });

  const progressWidth = bannerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View style={[styles.root, { backgroundColor: animatedBackground }]}>
      <Animated.View
        style={[
          styles.stageContainer,
          {
            opacity: languageAnim,
            transform: [{ translateX: gentleShakeX }, { translateY: gentleShakeY }],
          },
        ]}
      >
        {children}
      </Animated.View>

      {/* Full-screen non-blocking underwater wave animation */}
      <UnderwaterWaveOverlay active={isTurbulenceActive} />

      {/* Floating Global Animated Event Notification */}
      {activeBannerEvent ? (
        <Animated.View
          style={[
            styles.bannerContainer,
            {
              top: insets.top + 8,
              backgroundColor: theme.surfaceElevated,
              borderColor: activeBannerEvent.accentColor,
              opacity: bannerOpacity,
              transform: [{ translateY: bannerSlide }],
            },
          ]}
        >
          <Pressable onPress={dismissBannerEvent} style={styles.bannerInner}>
            <Animated.View
              style={[
                styles.bannerIconWrap,
                {
                  backgroundColor: activeBannerEvent.accentColor,
                  transform: [{ scale: pulseScale }],
                },
              ]}
            >
              <Ionicons
                name={activeBannerEvent.icon as keyof typeof Ionicons.glyphMap}
                size={20}
                color="#FFFFFF"
              />
            </Animated.View>

            <View style={styles.bannerTextCol}>
              <Text style={[styles.bannerTitle, { color: theme.text }]} numberOfLines={1}>
                {activeBannerEvent.title}
              </Text>
              <Text style={[styles.bannerSub, { color: theme.textSecondary }]} numberOfLines={2}>
                {activeBannerEvent.subtitle}
              </Text>
            </View>

            <Ionicons name="close" size={18} color={theme.textMuted} />
          </Pressable>

          <View style={[styles.progressTrack, { backgroundColor: theme.surfaceMuted }]}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  backgroundColor: activeBannerEvent.accentColor,
                  width: progressWidth,
                },
              ]}
            />
          </View>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  stageContainer: {
    flex: 1,
  },
  bannerContainer: {
    position: 'absolute',
    left: 14,
    right: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    zIndex: 100,
  },
  bannerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  bannerIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTextCol: {
    flex: 1,
    gap: 2,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  bannerSub: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },
  progressTrack: {
    height: 3,
    width: '100%',
  },
  progressFill: {
    height: '100%',
  },
});
