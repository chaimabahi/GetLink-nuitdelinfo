import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ReadyJourneyPreview } from '@/components/ReadyJourneyPreview';
import { useMission } from '@/context/MissionContext';

const PARTICLES = [
  { left: '12%', top: '20%', size: 4, delay: 0 },
  { left: '28%', top: '65%', size: 3, delay: 400 },
  { left: '48%', top: '16%', size: 5, delay: 800 },
  { left: '68%', top: '70%', size: 3.5, delay: 250 },
  { left: '84%', top: '24%', size: 4, delay: 650 },
  { left: '90%', top: '60%', size: 3, delay: 1000 },
] as const;

export function TunnelViewport() {
  const { t } = useTranslation();
  const {
    theme,
    themeAnim,
    journeyStatus,
    departure,
    destination,
    gpsState,
    travelDirection,
    locationZone,
    depthMeters,
    distanceTravelledKm,
    totalDistanceKm,
    progressRatio,
    isTurbulenceActive,
  } = useMission();

  const [sweepAnim] = useState(() => new Animated.Value(0));
  const [tunnelOpacity] = useState(() => new Animated.Value(0));
  const [welcomeOpacity] = useState(() => new Animated.Value(0));
  const [welcomeLift] = useState(() => new Animated.Value(8));
  const [glowPulse] = useState(() => new Animated.Value(0.55));
  const [rayShimmer] = useState(() => new Animated.Value(0.2));
  const [particleDrift] = useState(() => new Animated.Value(0));
  const [fish1Anim] = useState(() => new Animated.Value(0));
  const [fish2Anim] = useState(() => new Animated.Value(0));
  const [ringAnims] = useState(() => [
    new Animated.Value(0),
    new Animated.Value(0.25),
    new Animated.Value(0.5),
    new Animated.Value(0.75),
  ]);
  const [waveAnim] = useState(() => new Animated.Value(0));
  const [shuttleBob] = useState(() => new Animated.Value(0));
  const [trainPosAnim] = useState(() => new Animated.Value(progressRatio));
  const [trackWidth, setTrackWidth] = useState(260);
  const [isReadyPreviewOpen, setIsReadyPreviewOpen] = useState(true);

  const isApproaching = locationZone === 'APPROACHING_TUNNEL';
  const isInsideTunnel = locationZone === 'INSIDE_TUNNEL';
  const isMoving = journeyStatus === 'active' || gpsState === 'SIMULATION';
  const canShowReadyPreview =
    journeyStatus === 'ready' &&
    Boolean(departure && destination) &&
    !isInsideTunnel &&
    !isApproaching;
  const showReadyPreview = canShowReadyPreview && isReadyPreviewOpen;

  // Smooth horizontal shuttle progression along bottom rail
  useEffect(() => {
    Animated.timing(trainPosAnim, {
      toValue: progressRatio,
      duration: 500,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [progressRatio, trainPosAnim]);

  // 1. Entry transition: blue light wave sweep + fade in underwater atmosphere & welcome message
  useEffect(() => {
    Animated.timing(tunnelOpacity, {
      toValue: isInsideTunnel ? 1 : isApproaching ? 0.35 : 0,
      duration: 900,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start();

    if (isInsideTunnel) {
      sweepAnim.setValue(0);
      Animated.timing(sweepAnim, {
        toValue: 1,
        duration: 1350,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }).start();

      Animated.parallel([
        Animated.timing(welcomeOpacity, {
          toValue: 1,
          duration: 950,
          delay: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(welcomeLift, {
          toValue: 0,
          duration: 950,
          delay: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(welcomeOpacity, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(welcomeLift, {
          toValue: 8,
          duration: 400,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isInsideTunnel, isApproaching, tunnelOpacity, sweepAnim, welcomeOpacity, welcomeLift]);

  // 2. Futuristic circular tunnel sections & passing lights
  useEffect(() => {
    if (!isInsideTunnel && !isApproaching) {
      ringAnims.forEach((anim, idx) => anim.setValue(idx * 0.25));
      return;
    }

    const cycleMs = isInsideTunnel ? (isMoving ? 1550 : 2600) : 3200;
    const loops = ringAnims.map((anim, idx) => {
      const startPhase = idx * 0.25;
      anim.setValue(startPhase);
      return Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: 1,
            duration: Math.round(cycleMs * (1 - startPhase)),
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: startPhase,
            duration: Math.round(cycleMs * startPhase),
            easing: Easing.linear,
            useNativeDriver: true,
          }),
        ])
      );
    });

    loops.forEach((l) => l.start());
    return () => {
      loops.forEach((l) => l.stop());
    };
  }, [isInsideTunnel, isApproaching, isMoving, ringAnims]);

  // 3. Underwater atmosphere: light rays, floating particles, subtle fish silhouettes & glow
  useEffect(() => {
    if (!isInsideTunnel && !isApproaching) {
      return;
    }

    const rayLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(rayShimmer, {
          toValue: 0.45,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(rayShimmer, {
          toValue: 0.16,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(glowPulse, {
          toValue: 0.48,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const driftLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(particleDrift, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(particleDrift, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const fish1Loop = Animated.loop(
      Animated.sequence([
        Animated.timing(fish1Anim, {
          toValue: 1,
          duration: 7200,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(fish1Anim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );

    const fish2Loop = Animated.loop(
      Animated.sequence([
        Animated.delay(1400),
        Animated.timing(fish2Anim, {
          toValue: 1,
          duration: 8600,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(fish2Anim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );

    rayLoop.start();
    glowLoop.start();
    driftLoop.start();
    fish1Loop.start();
    fish2Loop.start();

    return () => {
      rayLoop.stop();
      glowLoop.stop();
      driftLoop.stop();
      fish1Loop.stop();
      fish2Loop.stop();
    };
  }, [
    isInsideTunnel,
    isApproaching,
    rayShimmer,
    glowPulse,
    particleDrift,
    fish1Anim,
    fish2Anim,
  ]);

  // 4. Water strip shimmer & subtle shuttle suspension bobbing
  useEffect(() => {
    const waveLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(waveAnim, {
          toValue: 1,
          duration: isTurbulenceActive ? 280 : 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(waveAnim, {
          toValue: 0,
          duration: isTurbulenceActive ? 280 : 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const bobLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(shuttleBob, {
          toValue: isMoving ? -1.5 : 0,
          duration: 380,
          useNativeDriver: true,
        }),
        Animated.timing(shuttleBob, {
          toValue: isMoving ? 1.5 : 0,
          duration: 380,
          useNativeDriver: true,
        }),
      ])
    );

    waveLoop.start();
    bobLoop.start();
    return () => {
      waveLoop.stop();
      bobLoop.stop();
    };
  }, [isTurbulenceActive, isMoving, waveAnim, shuttleBob]);

  // Smooth Deep Navy -> Electric Teal background interpolation
  const skyColor = themeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#0B7CA0', '#020B17'],
  });

  const seaStageBg = themeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#D6ECF8', '#031224'],
  });

  const sweepTranslateX = sweepAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-180, 360],
  });

  const sweepOpacity = sweepAnim.interpolate({
    inputRange: [0, 0.3, 0.7, 1],
    outputRange: [0, 0.75, 0.65, 0],
  });

  const particleTranslateY = particleDrift.interpolate({
    inputRange: [0, 1],
    outputRange: [6, -10],
  });

  const fish1X = fish1Anim.interpolate({
    inputRange: [0, 1],
    outputRange: [-40, 340],
  });

  const fish2X = fish2Anim.interpolate({
    inputRange: [0, 1],
    outputRange: [340, -40],
  });

  const waveTranslateX = waveAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-10, 10],
  });

  const maxShuttleTravel = Math.max(40, trackWidth - 104);
  const shuttleTranslateX = trainPosAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, maxShuttleTravel],
  });

  const statusLabel = isTurbulenceActive
    ? t('mission.statusTurbulence')
    : gpsState === 'SIMULATION'
      ? `SIMULATION • ${t(`mission.journeyStatus.${journeyStatus}`)}`
      : t(`mission.journeyStatus.${journeyStatus}`);

  const statusColor = isTurbulenceActive
    ? theme.warning
    : journeyStatus === 'active'
      ? theme.success
      : theme.primary;

  return (
    <Animated.View
      style={[
        styles.viewport,
        { backgroundColor: skyColor, borderColor: isInsideTunnel ? '#0EA5E9' : theme.border },
      ]}
    >
      {/* Top HUD */}
      <View style={styles.hudTop}>
        <View style={[styles.statusBadge, { backgroundColor: 'rgba(0,0,0,0.42)' }]}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={styles.statusText}>{statusLabel}</Text>
        </View>

        <View style={styles.hudRightGroup}>
          {gpsState === 'ESTIMATED_POSITION' ? (
            <View style={[styles.estimatedBadge, { backgroundColor: 'rgba(245, 158, 11, 0.25)' }]}>
              <Ionicons name="compass-outline" size={12} color="#FCD34D" />
              <Text style={styles.estimatedText}>{t('mission.gpsEstimatedShort')}</Text>
            </View>
          ) : null}

          <View style={[styles.clockBadge, { backgroundColor: 'rgba(0,0,0,0.42)' }]}>
            <Ionicons name="navigate" size={13} color="#FFFFFF" />
            <Text style={styles.clockText}>
              {distanceTravelledKm} / {totalDistanceKm} km
            </Text>
          </View>
        </View>
      </View>

      {/* Depth / Surface Indicator */}
      <View style={styles.channelBand}>
        <Animated.View
          style={[styles.waveStrip, { transform: [{ translateX: waveTranslateX }] }]}
        >
          <Ionicons name="water" size={14} color="rgba(94, 234, 212, 0.9)" />
          <Text style={styles.envText}>
            {depthMeters < 0
              ? t('mission.underwaterLabel', { depth: depthMeters })
              : t('mission.daylightLabel')}
          </Text>
          <Ionicons name="water" size={14} color="rgba(94, 234, 212, 0.9)" />
        </Animated.View>
      </View>

      {/* "Journey Beneath the Sea" Cinematic Viewport */}
      <Animated.View style={[styles.seaStage, { backgroundColor: seaStageBg }]}>
        {/* Surrounding Artistic Underwater Atmosphere (light rays, particles, sea shadows & fish) */}
        {(isInsideTunnel || isApproaching) && (
          <Animated.View
            pointerEvents="none"
            style={[styles.underseaLayer, { opacity: tunnelOpacity }]}
          >
            {/* Soft Upper Sea Gradient Band */}
            <View style={styles.seaSurfaceBand} />
            <View style={styles.seaAbyssBand} />

            {/* Soft Diagonal Light Rays */}
            <Animated.View style={[styles.lightRay1, { opacity: rayShimmer }]} />
            <Animated.View style={[styles.lightRay2, { opacity: rayShimmer }]} />

            {/* Floating Underwater Light Particles */}
            {PARTICLES.map((p, idx) => (
              <Animated.View
                key={idx}
                style={[
                  styles.particle,
                  {
                    left: p.left,
                    top: p.top,
                    width: p.size,
                    height: p.size,
                    borderRadius: p.size / 2,
                    transform: [{ translateY: particleTranslateY }],
                  },
                ]}
              />
            ))}

            {/* Subtle Fish Silhouettes Outside the Tunnel Walls */}
            <Animated.View
              style={[styles.fishTop, { transform: [{ translateX: fish1X }] }]}
            >
              <Ionicons name="fish" size={18} color="rgba(45, 212, 191, 0.24)" />
            </Animated.View>
            <Animated.View
              style={[
                styles.fishBottom,
                { transform: [{ translateX: fish2X }, { scaleX: -1 }] },
              ]}
            >
              <Ionicons name="fish" size={14} color="rgba(56, 189, 248, 0.2)" />
            </Animated.View>
          </Animated.View>
        )}

        {/* Futuristic Tunnel Capsule & Glowing Circular Sections */}
        <View style={styles.tunnelCapsule} pointerEvents="none">
          {/* Illuminated Electric-Blue Top & Bottom Tunnel Guide Lines */}
          <Animated.View style={[styles.guideLineTop, { opacity: tunnelOpacity }]} />
          <Animated.View style={[styles.guideLineBottom, { opacity: tunnelOpacity }]} />

          {(isInsideTunnel || isApproaching) &&
            ringAnims.map((anim, idx) => {
              const scale = anim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.24, 1.9],
              });
              const opacity = anim.interpolate({
                inputRange: [0, 0.2, 0.8, 1],
                outputRange: [0, 0.88, 0.6, 0],
              });

              return (
                <Animated.View
                  key={idx}
                  style={[
                    styles.circularSection,
                    {
                      opacity,
                      transform: [{ scale }],
                    },
                  ]}
                >
                  <View style={styles.ceilingNode} />
                  <View style={styles.waterReflectionEdge} />
                </Animated.View>
              );
            })}
        </View>

        {/* Sweeping Blue Light Wave on Tunnel Entry */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.lightWaveSweep,
            {
              opacity: sweepOpacity,
              transform: [{ translateX: sweepTranslateX }, { skewX: '-16deg' }],
            },
          ]}
        />

        {/* Elegant Animated Welcome Message */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.welcomeOverlay,
            {
              opacity: welcomeOpacity,
              transform: [{ translateY: welcomeLift }],
            },
          ]}
        >
          <Animated.View style={[styles.welcomeBackdrop, { opacity: glowPulse }]} />
          <Text style={styles.welcomeTitle}>{t('mission.tunnelWelcome')}</Text>
          <Text style={styles.welcomeSubtitle}>{t('mission.tunnelWelcomeSub')}</Text>
        </Animated.View>

        {/* Dynamic Route Preview when Trajet prêt */}
        {showReadyPreview ? (
          <ReadyJourneyPreview onClose={() => setIsReadyPreviewOpen(false)} />
        ) : null}

        {/* Reopen button when user closed the Trajet prêt animation preview */}
        {canShowReadyPreview && !isReadyPreviewOpen ? (
          <View style={styles.reopenWrap}>
            <Pressable
              onPress={() => setIsReadyPreviewOpen(true)}
              style={[
                styles.reopenBtn,
                { backgroundColor: theme.surface, borderColor: theme.primary },
              ]}
            >
              <Ionicons name="sparkles" size={14} color={theme.primary} />
              <Text style={[styles.reopenBtnText, { color: theme.primary }]}>
                {t('mission.readyOpenPreview')}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Bottom Progress Rail & Shuttle */}
        {!showReadyPreview ? (
          <View style={styles.bottomTrackBar}>
            <View style={styles.terminalsRow}>
              <Text style={[styles.terminalFlag, { color: isInsideTunnel ? '#5EEAD4' : '#64748B' }]}>
                {travelDirection === 'fr_to_uk' ? '🇫🇷 A' : '🇬🇧 A'}
              </Text>
              <Text style={[styles.kmCenter, { color: isInsideTunnel ? '#E0F2FE' : theme.textSecondary }]}>
                {Math.round(progressRatio * 100)}%
              </Text>
              <Text style={[styles.terminalFlag, { color: isInsideTunnel ? '#5EEAD4' : '#64748B' }]}>
                {travelDirection === 'fr_to_uk' ? '🇬🇧 B' : '🇫🇷 B'}
              </Text>
            </View>

            <View
              style={styles.railArea}
              onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
            >
              <View
                style={[
                  styles.railTrack,
                  { backgroundColor: isInsideTunnel ? 'rgba(45, 212, 191, 0.35)' : theme.border },
                ]}
              />
              <Animated.View
                style={[
                  styles.shuttleWrap,
                  {
                    transform: [
                      { translateX: shuttleTranslateX },
                      { translateY: shuttleBob },
                    ],
                  },
                ]}
              >
                <Animated.View style={[styles.headlightBeam, { opacity: tunnelOpacity }]} />
                <View style={styles.shuttleBody}>
                  <Ionicons name="subway" size={14} color="#FFFFFF" />
                  <Text style={styles.shuttleLabel}>Le Shuttle</Text>
                </View>
              </Animated.View>
            </View>
          </View>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  viewport: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 12,
    gap: 8,
  },
  hudTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  clockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  clockText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  channelBand: {
    alignItems: 'center',
    paddingVertical: 2,
  },
  waveStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  envText: {
    color: '#CCFBF1',
    fontSize: 12,
    fontWeight: '700',
  },
  seaStage: {
    height: 192,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'flex-end',
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  underseaLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  seaSurfaceBand: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 54,
    backgroundColor: 'rgba(13, 148, 136, 0.16)',
  },
  seaAbyssBand: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 62,
    backgroundColor: 'rgba(2, 6, 23, 0.55)',
  },
  lightRay1: {
    position: 'absolute',
    top: -18,
    left: '22%',
    width: 44,
    height: 160,
    borderRadius: 22,
    backgroundColor: 'rgba(45, 212, 191, 0.25)',
    transform: [{ rotate: '18deg' }],
  },
  lightRay2: {
    position: 'absolute',
    top: -22,
    right: '24%',
    width: 36,
    height: 150,
    borderRadius: 18,
    backgroundColor: 'rgba(56, 189, 248, 0.22)',
    transform: [{ rotate: '-16deg' }],
  },
  particle: {
    position: 'absolute',
    backgroundColor: 'rgba(94, 234, 212, 0.55)',
  },
  fishTop: {
    position: 'absolute',
    top: 16,
  },
  fishBottom: {
    position: 'absolute',
    bottom: 52,
  },
  tunnelCapsule: {
    position: 'absolute',
    top: 22,
    left: 16,
    right: 16,
    bottom: 44,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideLineTop: {
    position: 'absolute',
    top: 2,
    left: 24,
    right: 24,
    height: 1.5,
    backgroundColor: 'rgba(56, 189, 248, 0.48)',
  },
  guideLineBottom: {
    position: 'absolute',
    bottom: 2,
    left: 24,
    right: 24,
    height: 1.5,
    backgroundColor: 'rgba(45, 212, 191, 0.45)',
  },
  circularSection: {
    position: 'absolute',
    width: 118,
    height: 118,
    borderRadius: 59,
    borderWidth: 2,
    borderColor: 'rgba(45, 212, 191, 0.55)',
    alignItems: 'center',
  },
  ceilingNode: {
    marginTop: 3,
    width: 22,
    height: 3.5,
    borderRadius: 999,
    backgroundColor: '#5EEAD4',
  },
  waterReflectionEdge: {
    position: 'absolute',
    bottom: 4,
    width: 28,
    height: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(56, 189, 248, 0.45)',
  },
  lightWaveSweep: {
    position: 'absolute',
    top: -10,
    bottom: -10,
    width: 72,
    backgroundColor: 'rgba(56, 189, 248, 0.34)',
  },
  welcomeOverlay: {
    position: 'absolute',
    top: 44,
    left: 18,
    right: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  welcomeBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 16,
    backgroundColor: 'rgba(3, 21, 39, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.5)',
  },
  welcomeTitle: {
    color: '#ECFEFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.4,
    textShadowColor: 'rgba(45, 212, 191, 0.85)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  welcomeSubtitle: {
    color: '#99F6E4',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  bottomTrackBar: {
    gap: 4,
    zIndex: 10,
  },
  terminalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  terminalFlag: {
    fontSize: 11,
    fontWeight: '800',
  },
  kmCenter: {
    fontSize: 11,
    fontWeight: '800',
  },
  railArea: {
    height: 32,
    justifyContent: 'center',
    position: 'relative',
  },
  railTrack: {
    height: 3,
    borderRadius: 999,
    width: '100%',
  },
  shuttleWrap: {
    position: 'absolute',
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  shuttleBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1.5,
    backgroundColor: '#006E8C',
    borderColor: '#FFFFFF',
  },
  shuttleLabel: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  headlightBeam: {
    position: 'absolute',
    right: -30,
    width: 32,
    height: 16,
    borderRadius: 999,
    backgroundColor: 'rgba(94, 234, 212, 0.55)',
  },
  hudRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  estimatedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.55)',
  },
  estimatedText: {
    color: '#FEF3C7',
    fontSize: 10,
    fontWeight: '800',
  },
  reopenWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reopenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  reopenBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
