import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { CrossingMapCard } from '@/components/CrossingMapCard';
import { HiddenDemoBar } from '@/components/HiddenDemoBar';
import { MissionHeader } from '@/components/MissionHeader';
import { TunnelProgressTrack } from '@/components/TunnelProgressTrack';
import { TunnelViewport } from '@/components/TunnelViewport';
import { useMission } from '@/context/MissionContext';

export default function MissionHomeScreen() {
  const { t } = useTranslation();
  const {
    theme,
    language,
    playerName,
    journeyStatus,
    departure,
    destination,
    crossesTunnel,
    currentStageId,
    gpsPermissionStatus,
    distanceTravelledKm,
    remainingDistanceKm,
    totalDistanceKm,
    progressRatio,
    depthMeters,
    demoMode,
    offlinePack,
    facts,
    scores,
    activities,
    requestGpsPermission,
    confirmAndStartJourney,
    pauseJourney,
    resumeJourney,
    resetJourney,
    runPreloadPack,
  } = useMission();

  const [preloading, setPreloading] = useState(false);

  const totalXp = useMemo(() => {
    const gameXp = scores.reduce((acc, s) => acc + s.score, 0);
    const actXp = activities
      .filter((a) => a.completed)
      .reduce((acc, a) => acc + a.points, 0);
    return gameXp + actXp;
  }, [scores, activities]);

  const currentFact = useMemo(() => {
    if (facts.length === 0) return null;
    let chosen = facts[0];
    for (const fact of facts) {
      if (distanceTravelledKm >= fact.kmMarker) {
        chosen = fact;
      }
    }
    return chosen;
  }, [facts, distanceTravelledKm]);

  const handlePreload = async () => {
    setPreloading(true);
    try {
      await runPreloadPack();
    } finally {
      setPreloading(false);
    }
  };

  const canStart = Boolean(departure && destination);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <MissionHeader />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Welcome & XP Banner */}
        <View style={styles.welcomeRow}>
          <View style={styles.welcomeTextCol}>
            <Text style={[styles.welcomeTitle, { color: theme.text }]}>
              {t('mission.welcomeFamily', { name: playerName })}
            </Text>
            <Text style={[styles.stageDesc, { color: theme.textSecondary }]}>
              {t(`stages.${currentStageId}.title`)} — {t(`stages.${currentStageId}.desc`)}
            </Text>
          </View>
          <View style={[styles.xpBadge, { backgroundColor: theme.accentSoft }]}>
            <Ionicons name="star" size={16} color={theme.accent} />
            <Text style={[styles.xpText, { color: theme.text }]}>
              {totalXp} {t('common.xp')}
            </Text>
          </View>
        </View>

        {/* Hidden Demo Controls (only visible after 5-tap logo unlock) */}
        <HiddenDemoBar />

        {/* GPS Permission Prompt if not yet granted */}
        {gpsPermissionStatus !== 'granted' ? (
          <View
            style={[
              styles.permBanner,
              { backgroundColor: theme.primarySoft, borderColor: theme.primary },
            ]}
          >
            <Ionicons name="navigate-circle" size={20} color={theme.primary} />
            <Text style={[styles.permText, { color: theme.text }]}>
              {t('mission.gpsPermissionPrompt')}
            </Text>
            <Pressable
              onPress={() => void requestGpsPermission()}
              style={[styles.permBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={[styles.permBtnText, { color: theme.primaryText }]}>
                {t('mission.grantGps')}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* User-Defined Interactive Map */}
        <CrossingMapCard />

        {/* Live Animated Eurotunnel Viewport */}
        <TunnelViewport />

        {/* GPS Journey Telemetry & Controls */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleGroup}>
              <Ionicons name="navigate" size={18} color={theme.primary} />
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                {t('mission.crossingTimerTitle')}
              </Text>
            </View>
            <Text style={[styles.pctReadout, { color: theme.primary }]}>
              {Math.round(progressRatio * 100)}%
            </Text>
          </View>

          <View style={styles.telemetryGrid}>
            <View style={[styles.telemetryBox, { backgroundColor: theme.surfaceMuted }]}>
              <Text style={[styles.telemetryLabel, { color: theme.textMuted }]}>
                {t('mission.travelledLabel')}
              </Text>
              <Text style={[styles.telemetryValue, { color: theme.text }]}>
                {distanceTravelledKm} {t('common.km')}
              </Text>
            </View>
            <View style={[styles.telemetryBox, { backgroundColor: theme.surfaceMuted }]}>
              <Text style={[styles.telemetryLabel, { color: theme.textMuted }]}>
                {t('mission.remainingLabel')}
              </Text>
              <Text style={[styles.telemetryValue, { color: theme.text }]}>
                {remainingDistanceKm !== null
                  ? `${remainingDistanceKm} ${t('common.km')}`
                  : '—'}
              </Text>
            </View>
            <View style={[styles.telemetryBox, { backgroundColor: theme.surfaceMuted }]}>
              <Text style={[styles.telemetryLabel, { color: theme.textMuted }]}>
                {t('mission.depthLabel')}
              </Text>
              <Text style={[styles.telemetryValue, { color: theme.text }]}>
                {depthMeters} {t('common.meters')}
              </Text>
            </View>
          </View>

          <Text style={[styles.routeInfoText, { color: theme.textSecondary }]}>
            {canStart
              ? crossesTunnel
                ? t('mission.routeTunnelDetected', { km: totalDistanceKm })
                : t('mission.routeStandardDetected', { km: totalDistanceKm })
              : t('mission.selectRouteInstruction')}
          </Text>

          {demoMode === 'simulation' ? (
            <Text style={[styles.subLabel, { color: theme.textSecondary }]}>
              {t('mission.checkpointsTitle')}
            </Text>
          ) : null}
          <TunnelProgressTrack
            progressRatio={progressRatio}
            compact={demoMode !== 'simulation'}
          />

          {/* Primary Journey Controls */}
          <View style={styles.controlsRow}>
            {journeyStatus === 'selecting' || journeyStatus === 'ready' || journeyStatus === 'completed' ? (
              <Pressable
                onPress={() => void confirmAndStartJourney()}
                disabled={!canStart}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: canStart ? theme.primary : theme.surfaceMuted,
                  },
                ]}
              >
                <Ionicons
                  name="play"
                  size={16}
                  color={canStart ? theme.primaryText : theme.textMuted}
                />
                <Text
                  style={[
                    styles.primaryBtnText,
                    { color: canStart ? theme.primaryText : theme.textMuted },
                  ]}
                >
                  {t('mission.startCrossing')}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={journeyStatus === 'active' ? pauseJourney : resumeJourney}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor:
                      journeyStatus === 'active' ? theme.warning : theme.success,
                  },
                ]}
              >
                <Ionicons
                  name={journeyStatus === 'active' ? 'pause' : 'play'}
                  size={16}
                  color="#FFFFFF"
                />
                <Text style={[styles.primaryBtnText, { color: '#FFFFFF' }]}>
                  {journeyStatus === 'active'
                    ? t('mission.pauseCrossing')
                    : t('mission.resumeCrossing')}
                </Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => void resetJourney(false)}
              accessibilityLabel={t('mission.resetCrossing')}
              style={[styles.iconBtn, { backgroundColor: theme.surfaceMuted }]}
            >
              <Ionicons name="refresh" size={18} color={theme.textSecondary} />
            </Pressable>

            <Pressable
              onPress={() => void resetJourney(true)}
              accessibilityLabel={t('mission.clearRoute')}
              style={[styles.iconBtn, { backgroundColor: theme.surfaceMuted }]}
            >
              <Ionicons name="trash-outline" size={17} color={theme.danger} />
            </Pressable>
          </View>
        </View>

        {/* Preload Offline Pack Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleGroup}>
              <Ionicons
                name={offlinePack.offlineReady ? 'checkmark-circle' : 'download'}
                size={20}
                color={offlinePack.offlineReady ? theme.success : theme.warning}
              />
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                {t('mission.preloadTitle')}
              </Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: offlinePack.offlineReady
                    ? theme.successSoft
                    : theme.warningSoft,
                },
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  { color: offlinePack.offlineReady ? theme.success : theme.warning },
                ]}
              >
                {offlinePack.offlineReady ? '100% Offline' : 'Pending'}
              </Text>
            </View>
          </View>

          <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
            {offlinePack.offlineReady ? t('mission.preloadReady') : t('mission.preloadNotReady')}
          </Text>
          <Text style={[styles.metaText, { color: theme.textMuted }]}>
            {t('mission.preloadStats', {
              questions: offlinePack.totalQuestions,
              activities: offlinePack.totalActivities,
              facts: offlinePack.totalFacts,
            })}
          </Text>

          <Pressable
            onPress={() => void handlePreload()}
            disabled={preloading}
            style={[
              styles.outlineBtn,
              { borderColor: theme.primary, backgroundColor: theme.primarySoft },
            ]}
          >
            <Ionicons name="cloud-done" size={16} color={theme.primary} />
            <Text style={[styles.outlineBtnText, { color: theme.primary }]}>
              {preloading ? t('common.loading') : t('mission.preloadAction')}
            </Text>
          </Pressable>
        </View>

        {/* Km-by-km Underwater Fact */}
        {currentFact ? (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.primarySoft, borderColor: theme.primary },
            ]}
          >
            <View style={styles.cardTitleGroup}>
              <Ionicons
                name={currentFact.icon as keyof typeof Ionicons.glyphMap}
                size={18}
                color={theme.primary}
              />
              <Text style={[styles.cardTitle, { color: theme.primary }]}>
                {t('mission.factTitle', { km: currentFact.kmMarker })}
              </Text>
            </View>
            <Text style={[styles.factTitle, { color: theme.text }]}>
              {language === 'fr' ? currentFact.titleFr : currentFact.titleEn}
            </Text>
            <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
              {language === 'fr' ? currentFact.bodyFr : currentFact.bodyEn}
            </Text>
          </View>
        ) : null}

        {/* Quick Offline Launchers */}
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {t('mission.quickLaunchTitle')}
        </Text>
        <View style={styles.quickGrid}>
          <Pressable
            onPress={() => router.push('/quiz')}
            style={[styles.quickCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <View style={[styles.quickIcon, { backgroundColor: theme.primarySoft }]}>
              <Ionicons name="help-circle" size={24} color={theme.primary} />
            </View>
            <Text style={[styles.quickLabel, { color: theme.text }]}>
              {t('mission.playQuiz')}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/memory')}
            style={[styles.quickCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <View style={[styles.quickIcon, { backgroundColor: theme.accentSoft }]}>
              <Ionicons name="grid" size={24} color={theme.accent} />
            </View>
            <Text style={[styles.quickLabel, { color: theme.text }]}>
              {t('mission.playMemory')}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/family')}
            style={[styles.quickCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <View style={[styles.quickIcon, { backgroundColor: theme.successSoft }]}>
              <Ionicons name="people" size={24} color={theme.success} />
            </View>
            <Text style={[styles.quickLabel, { color: theme.text }]}>
              {t('mission.playFamily')}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 14,
  },
  welcomeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  welcomeTextCol: {
    flex: 1,
    gap: 4,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  stageDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  xpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  xpText: {
    fontSize: 13,
    fontWeight: '800',
  },
  permBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  permText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  permBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  permBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  card: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  pctReadout: {
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  telemetryGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  telemetryBox: {
    flex: 1,
    borderRadius: 12,
    padding: 10,
    gap: 3,
  },
  telemetryLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  telemetryValue: {
    fontSize: 15,
    fontWeight: '800',
  },
  routeInfoText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  subLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  outlineBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  factTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
  },
  quickGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  quickCard: {
    flex: 1,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  quickIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
});
