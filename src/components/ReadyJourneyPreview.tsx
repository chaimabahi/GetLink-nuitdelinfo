import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { TERMINAL_COORDINATES, haversineDistanceKm } from '@/constants/crossing';
import { useMission } from '@/context/MissionContext';
import type { GeoPoint } from '@/types/mission';

function formatPointName(
  point: GeoPoint,
  fallbackLabel: string,
  gpsLabel: string
): string {
  if (point.label) {
    if (point.label === 'GPS') return gpsLabel;
    return point.label;
  }
  if (haversineDistanceKm(point, TERMINAL_COORDINATES.franceCoquelles) <= 4) {
    return TERMINAL_COORDINATES.franceCoquelles.label;
  }
  if (haversineDistanceKm(point, TERMINAL_COORDINATES.ukFolkestone) <= 4) {
    return TERMINAL_COORDINATES.ukFolkestone.label;
  }
  const regionTag = point.longitude >= 1.47 ? 'FR' : 'UK';
  return `${fallbackLabel} (${regionTag} ${point.latitude.toFixed(2)}°, ${point.longitude.toFixed(2)}°)`;
}

interface ReadyJourneyPreviewProps {
  onClose?: () => void;
}

export function ReadyJourneyPreview({ onClose }: ReadyJourneyPreviewProps) {
  const { t } = useTranslation();
  const {
    theme,
    departure,
    destination,
    crossesTunnel,
    totalDistanceKm,
    gpsState,
  } = useMission();

  const [trackWidth, setTrackWidth] = useState(260);
  const [replayNonce, setReplayNonce] = useState(0);

  // Journey progress along preview cycle: 0 -> 1 (travel + arrival celebration)
  const [previewAnim] = useState(() => new Animated.Value(0));
  // Smooth entrance/update transition whenever departure or destination changes
  const [transitionAnim] = useState(() => new Animated.Value(0));
  // Continuous gentle pulse on location pins
  const [pinPulseAnim] = useState(() => new Animated.Value(0));
  // Vehicle vertical suspension bob
  const [bobAnim] = useState(() => new Animated.Value(0));

  const routeSignature = useMemo(() => {
    if (!departure || !destination) return 'none';
    return `${departure.latitude.toFixed(5)},${departure.longitude.toFixed(5)}->${destination.latitude.toFixed(5)},${destination.longitude.toFixed(5)}`;
  }, [departure, destination]);

  // Smooth transition when the user selects or changes departure/destination
  useEffect(() => {
    transitionAnim.setValue(0);
    Animated.spring(transitionAnim, {
      toValue: 1,
      friction: 8,
      tension: 65,
      useNativeDriver: true,
    }).start();
  }, [routeSignature, transitionAnim]);

  // Ambient pin beacon pulse + vehicle bob
  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pinPulseAnim, {
          toValue: 1,
          duration: 1100,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pinPulseAnim, {
          toValue: 0,
          duration: 900,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );

    const bobLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bobAnim, {
          toValue: -2,
          duration: 340,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bobAnim, {
          toValue: 1.5,
          duration: 340,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    pulseLoop.start();
    bobLoop.start();
    return () => {
      pulseLoop.stop();
      bobLoop.stop();
    };
  }, [pinPulseAnim, bobAnim]);

  // Progressive route travel & arrival animation loop (restarts smoothly on route change or tap)
  useEffect(() => {
    previewAnim.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        // Travel smoothly from departure (0) to destination (0.85)
        Animated.timing(previewAnim, {
          toValue: 0.85,
          duration: 2700,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        // Hold briefly at destination for arrival animation (0.85 -> 1)
        Animated.timing(previewAnim, {
          toValue: 1,
          duration: 1050,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(350),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [routeSignature, replayNonce, previewAnim]);

  if (!departure || !destination) return null;

  const departureName = formatPointName(
    departure,
    t('mission.readyDepartureLabel'),
    t('mission.readyGpsLabel')
  );
  const destinationName = formatPointName(
    destination,
    t('mission.readyDestinationLabel'),
    t('mission.readyGpsLabel')
  );

  // Inner route span between departure pin center and destination pin center
  const routeSpan = Math.max(80, trackWidth - 52);

  // Route progress normalized to [0..1] during the 0..0.85 travel window
  const travelProgress = previewAnim.interpolate({
    inputRange: [0, 0.85, 1],
    outputRange: [0, 1, 1],
    extrapolate: 'clamp',
  });

  // Left-anchored scaleX via translateX compensation (100% native driver)
  const glowScaleX = travelProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.001, 1],
  });
  const glowTranslateX = travelProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-routeSpan / 2, 0],
  });

  const vehicleTranslateX = travelProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, routeSpan],
  });

  const vehicleScale = previewAnim.interpolate({
    inputRange: [0, 0.08, 0.78, 0.88, 1],
    outputRange: [0.85, 1, 1, 1.12, 0.96],
  });

  // Moving luminous particles along the active route
  const particle1X = previewAnim.interpolate({
    inputRange: [0, 0.25, 0.85, 1],
    outputRange: [0, routeSpan * 0.32, routeSpan, routeSpan],
  });
  const particle1Opacity = previewAnim.interpolate({
    inputRange: [0, 0.1, 0.78, 0.86, 1],
    outputRange: [0, 0.95, 0.9, 0, 0],
  });

  const particle2X = previewAnim.interpolate({
    inputRange: [0, 0.15, 0.65, 0.85, 1],
    outputRange: [0, 0, routeSpan * 0.7, routeSpan, routeSpan],
  });
  const particle2Opacity = previewAnim.interpolate({
    inputRange: [0, 0.14, 0.24, 0.8, 0.88, 1],
    outputRange: [0, 0, 0.95, 0.85, 0, 0],
  });

  const particle3X = previewAnim.interpolate({
    inputRange: [0, 0.3, 0.82, 1],
    outputRange: [0, 0, routeSpan, routeSpan],
  });
  const particle3Opacity = previewAnim.interpolate({
    inputRange: [0, 0.28, 0.4, 0.82, 0.9, 1],
    outputRange: [0, 0, 0.9, 0.8, 0, 0],
  });

  // Animated beacon rings
  const beaconScale = pinPulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.55],
  });
  const beaconOpacity = pinPulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 0],
  });

  // Destination arrival burst animation (triggers as vehicle reaches B)
  const arrivalRippleScale = previewAnim.interpolate({
    inputRange: [0.78, 0.86, 1],
    outputRange: [0.8, 1.15, 1.85],
    extrapolate: 'clamp',
  });
  const arrivalRippleOpacity = previewAnim.interpolate({
    inputRange: [0.78, 0.86, 0.96, 1],
    outputRange: [0, 0.85, 0.35, 0],
    extrapolate: 'clamp',
  });
  const arrivalBadgeScale = previewAnim.interpolate({
    inputRange: [0.76, 0.86, 0.95, 1],
    outputRange: [0.6, 1.14, 1, 0.85],
    extrapolate: 'clamp',
  });
  const arrivalBadgeOpacity = previewAnim.interpolate({
    inputRange: [0.76, 0.85, 0.96, 1],
    outputRange: [0, 1, 1, 0],
    extrapolate: 'clamp',
  });

  // Route card entrance transition
  const cardScale = transitionAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1],
  });
  const cardTranslateY = transitionAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [8, 0],
  });

  const isDark = theme.isDark;
  const stageTint = isDark ? 'rgba(11, 124, 160, 0.16)' : 'rgba(255, 255, 255, 0.58)';
  const railTrackBg = isDark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(11, 124, 160, 0.18)';
  const routeLineColor = crossesTunnel ? '#06B6D4' : theme.primary;
  const arrivalColor = '#10B981';

  return (
    <Pressable
      onPress={() => setReplayNonce((n) => n + 1)}
      accessibilityRole="button"
      accessibilityLabel={t('mission.readyTapHint')}
      style={styles.wrapper}
    >
      <Animated.View
        style={[
          styles.innerContainer,
          {
            opacity: transitionAnim,
            transform: [{ scale: cardScale }, { translateY: cardTranslateY }],
          },
        ]}
      >
        {/* Top Preview Header Pill */}
        <View style={styles.topRow}>
          <View
            style={[
              styles.previewPill,
              { backgroundColor: stageTint, borderColor: theme.border },
            ]}
          >
            <View style={[styles.liveDot, { backgroundColor: routeLineColor }]} />
            <Text style={[styles.previewTitle, { color: theme.text }]} numberOfLines={1}>
              {t('mission.readyPreviewBadge')} •{' '}
              {crossesTunnel ? t('mission.readyTunnelVia') : t('mission.readyRoadVia')}
            </Text>
          </View>

          <View style={styles.topRightActions}>
            <View
              style={[
                styles.gpsPill,
                {
                  backgroundColor: stageTint,
                  borderColor:
                    gpsState === 'GPS_ACTIVE'
                      ? theme.success
                      : gpsState === 'ESTIMATED_POSITION'
                        ? theme.warning
                        : theme.border,
                },
              ]}
            >
              <Ionicons
                name={gpsState === 'GPS_ACTIVE' ? 'locate' : 'compass-outline'}
                size={11}
                color={
                  gpsState === 'GPS_ACTIVE'
                    ? theme.success
                    : gpsState === 'ESTIMATED_POSITION'
                      ? theme.warning
                      : theme.textMuted
                }
              />
              <Text
                style={[
                  styles.replayText,
                  {
                    color:
                      gpsState === 'GPS_ACTIVE'
                        ? theme.success
                        : gpsState === 'ESTIMATED_POSITION'
                          ? theme.warning
                          : theme.primary,
                  },
                ]}
              >
                {totalDistanceKm} {t('common.km')}
              </Text>
            </View>

            {onClose ? (
              <Pressable
                onPress={onClose}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('mission.readyClosePreview')}
                style={[
                  styles.closeBtn,
                  { backgroundColor: stageTint, borderColor: theme.border },
                ]}
              >
                <Ionicons name="close" size={14} color={theme.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Animated Route Stage: Departure Pin -> Glowing Track + Particles + Vehicle -> Destination Pin */}
        <View
          style={styles.routeStage}
          onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
        >
          {/* Base Rail */}
          <View style={[styles.railContainer, { width: routeSpan }]}>
            <View style={[styles.baseRail, { backgroundColor: railTrackBg }]} />

            {/* Subtle Tunnel Section Highlight when route crosses the Channel Tunnel */}
            {crossesTunnel ? (
              <View style={styles.tunnelZonePill} />
            ) : null}

            {/* Progressive Glowing Route Line */}
            <Animated.View
              style={[
                styles.glowRail,
                {
                  width: routeSpan,
                  backgroundColor: routeLineColor,
                  shadowColor: routeLineColor,
                  transform: [{ translateX: glowTranslateX }, { scaleX: glowScaleX }],
                },
              ]}
            />

            {/* Moving Luminous Particles */}
            <Animated.View
              style={[
                styles.particle,
                {
                  backgroundColor: '#A5F3FC',
                  opacity: particle1Opacity,
                  transform: [{ translateX: particle1X }],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.particleSmall,
                {
                  backgroundColor: '#38BDF8',
                  opacity: particle2Opacity,
                  transform: [{ translateX: particle2X }],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.particle,
                {
                  backgroundColor: '#FFFFFF',
                  opacity: particle3Opacity,
                  transform: [{ translateX: particle3X }],
                },
              ]}
            />
          </View>

          {/* Animated Departure Pin (Left) */}
          <View style={styles.departurePinAnchor}>
            <Animated.View
              style={[
                styles.pinHalo,
                {
                  backgroundColor: theme.primary,
                  opacity: beaconOpacity,
                  transform: [{ scale: beaconScale }],
                },
              ]}
            />
            <View
              style={[
                styles.pinCircle,
                { backgroundColor: theme.primary, borderColor: '#FFFFFF' },
              ]}
            >
              <Ionicons name="locate" size={14} color="#FFFFFF" />
            </View>
          </View>

          {/* Moving Vehicle Traveling Along the Animated Route */}
          <Animated.View
            style={[
              styles.vehicleWrap,
              {
                transform: [
                  { translateX: vehicleTranslateX },
                  { translateY: bobAnim },
                  { scale: vehicleScale },
                ],
              },
            ]}
          >
            <View
              style={[
                styles.vehicleBadge,
                {
                  backgroundColor: crossesTunnel ? '#0284C7' : theme.primary,
                  borderColor: '#FFFFFF',
                  shadowColor: routeLineColor,
                },
              ]}
            >
              <Ionicons
                name={crossesTunnel ? 'subway' : 'car-sport'}
                size={15}
                color="#FFFFFF"
              />
            </View>
          </Animated.View>

          {/* Animated Destination Pin & Arrival Effect (Right) */}
          <View style={styles.destinationPinAnchor}>
            {/* Arrival Expanding Halo Ring */}
            <Animated.View
              style={[
                styles.arrivalHalo,
                {
                  borderColor: arrivalColor,
                  backgroundColor: 'rgba(16, 185, 129, 0.22)',
                  opacity: arrivalRippleOpacity,
                  transform: [{ scale: arrivalRippleScale }],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.pinHalo,
                {
                  backgroundColor: arrivalColor,
                  opacity: beaconOpacity,
                  transform: [{ scale: beaconScale }],
                },
              ]}
            />
            <View
              style={[
                styles.pinCircle,
                { backgroundColor: arrivalColor, borderColor: '#FFFFFF' },
              ]}
            >
              <Ionicons name="flag" size={13} color="#FFFFFF" />
            </View>

            {/* Floating Arrival Sparkle Badge */}
            <Animated.View
              style={[
                styles.arrivalPopBadge,
                {
                  backgroundColor: arrivalColor,
                  opacity: arrivalBadgeOpacity,
                  transform: [{ scale: arrivalBadgeScale }],
                },
              ]}
            >
              <Ionicons name="checkmark" size={11} color="#FFFFFF" />
            </Animated.View>
          </View>
        </View>

        {/* Bottom Departure & Destination Names Card Row */}
        <View style={styles.locationsRow}>
          <View
            style={[
              styles.locationCard,
              { backgroundColor: stageTint, borderColor: theme.border },
            ]}
          >
            <View style={styles.locLabelRow}>
              <View style={[styles.locDot, { backgroundColor: theme.primary }]} />
              <Text style={[styles.locMeta, { color: theme.textMuted }]}>
                {t('mission.readyDepartureLabel')}
              </Text>
            </View>
            <Text style={[styles.locName, { color: theme.text }]} numberOfLines={1}>
              {departureName}
            </Text>
          </View>

          <View style={styles.midArrowWrap}>
            <Ionicons name="arrow-forward" size={14} color={theme.primary} />
            <Text style={[styles.tapHint, { color: theme.textMuted }]} numberOfLines={1}>
              {t('mission.readyTapHint')}
            </Text>
          </View>

          <View
            style={[
              styles.locationCard,
              styles.locationCardRight,
              { backgroundColor: stageTint, borderColor: theme.border },
            ]}
          >
            <View style={[styles.locLabelRow, styles.locLabelRight]}>
              <Text style={[styles.locMeta, { color: theme.textMuted }]}>
                {t('mission.readyDestinationLabel')}
              </Text>
              <View style={[styles.locDot, { backgroundColor: arrivalColor }]} />
            </View>
            <Text
              style={[styles.locName, styles.locNameRight, { color: theme.text }]}
              numberOfLines={1}
            >
              {destinationName}
            </Text>
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  innerContainer: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  previewTitle: {
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gpsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  replayText: {
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  routeStage: {
    height: 68,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  railContainer: {
    height: 16,
    justifyContent: 'center',
    position: 'relative',
  },
  baseRail: {
    height: 4,
    borderRadius: 999,
    width: '100%',
  },
  tunnelZonePill: {
    position: 'absolute',
    left: '32%',
    width: '36%',
    height: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(6, 182, 212, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.4)',
  },
  glowRail: {
    position: 'absolute',
    left: 0,
    height: 5,
    borderRadius: 999,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.75,
    shadowRadius: 6,
    elevation: 4,
  },
  particle: {
    position: 'absolute',
    left: -3,
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  particleSmall: {
    position: 'absolute',
    left: -2,
    width: 4,
    height: 4,
    borderRadius: 999,
  },
  departurePinAnchor: {
    position: 'absolute',
    left: 12,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destinationPinAnchor: {
    position: 'absolute',
    right: 12,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinHalo: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 999,
  },
  arrivalHalo: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 999,
    borderWidth: 2,
  },
  pinCircle: {
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  arrivalPopBadge: {
    position: 'absolute',
    top: -12,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    zIndex: 5,
  },
  vehicleWrap: {
    position: 'absolute',
    left: 11,
    zIndex: 4,
  },
  vehicleBadge: {
    width: 30,
    height: 30,
    borderRadius: 999,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 5,
    elevation: 5,
  },
  locationsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  locationCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 6,
    gap: 2,
  },
  locationCardRight: {
    alignItems: 'flex-end',
  },
  locLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locLabelRight: {
    justifyContent: 'flex-end',
  },
  locDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  locMeta: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  locName: {
    fontSize: 12,
    fontWeight: '800',
  },
  locNameRight: {
    textAlign: 'right',
  },
  midArrowWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    maxWidth: 66,
  },
  tapHint: {
    fontSize: 9,
    fontWeight: '600',
    textAlign: 'center',
  },
});
