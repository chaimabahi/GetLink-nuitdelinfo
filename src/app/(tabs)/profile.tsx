import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { MissionHeader } from '@/components/MissionHeader';
import { useMission } from '@/context/MissionContext';
import type { ThemeMode } from '@/types/mission';

export default function ProfileSyncScreen() {
  const { t } = useTranslation();
  const {
    theme,
    themeMode,
    autoLanguage,
    playerName,
    currentStageId,
    network,
    pendingSyncCount,
    lastSyncAt,
    scores,
    activities,
    setPlayerName,
    setAutoLanguage,
    setThemeMode,
    setSimulatedOffline,
    setSimulatedDegraded,
    triggerSyncNow,
  } = useMission();

  const [nameInput, setNameInput] = useState(playerName);
  const [syncing, setSyncing] = useState(false);

  const completedActivities = useMemo(
    () => activities.filter((a) => a.completed).length,
    [activities]
  );

  const totalScore = useMemo(() => {
    const gameTotal = scores.reduce((acc, s) => acc + s.score, 0);
    const actTotal = activities
      .filter((a) => a.completed)
      .reduce((acc, a) => acc + a.points, 0);
    return gameTotal + actTotal;
  }, [scores, activities]);

  const badges = useMemo(
    () => [
      {
        id: 'explorer',
        label: t('profile.badges.explorer'),
        icon: 'water' as const,
        unlocked: currentStageId === 'midpoint' || currentStageId === 'folkestone_exit' || currentStageId === 'return_france',
      },
      {
        id: 'quizMaster',
        label: t('profile.badges.quizMaster'),
        icon: 'school' as const,
        unlocked: scores.some((s) => s.gameType === 'quiz' && s.score >= 30),
      },
      {
        id: 'memoryStar',
        label: t('profile.badges.memoryStar'),
        icon: 'sparkles' as const,
        unlocked: scores.some((s) => s.gameType === 'memory'),
      },
      {
        id: 'familyTeam',
        label: t('profile.badges.familyTeam'),
        icon: 'people' as const,
        unlocked: completedActivities >= 3,
      },
      {
        id: 'syncedUp',
        label: t('profile.badges.syncedUp'),
        icon: 'cloud-done' as const,
        unlocked: Boolean(lastSyncAt) && pendingSyncCount === 0,
      },
    ],
    [t, currentStageId, scores, completedActivities, lastSyncAt, pendingSyncCount]
  );

  const handleSaveName = () => {
    void setPlayerName(nameInput);
  };

  const handleSyncPress = async () => {
    setSyncing(true);
    try {
      await triggerSyncNow();
    } finally {
      setSyncing(false);
    }
  };

  const themeOptions: { id: ThemeMode; label: string }[] = [
    { id: 'auto', label: t('common.auto') },
    { id: 'light', label: t('common.lightMode') },
    { id: 'dark', label: t('common.darkMode') },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <MissionHeader />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>{t('profile.title')}</Text>

        {/* Family Profile Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            {t('profile.familyProfile')}
          </Text>

          <Text style={[styles.label, { color: theme.textSecondary }]}>
            {t('profile.playerNameLabel')}
          </Text>
          <View style={styles.nameRow}>
            <TextInput
              value={nameInput}
              onChangeText={setNameInput}
              style={[
                styles.input,
                {
                  color: theme.text,
                  backgroundColor: theme.surfaceMuted,
                  borderColor: theme.border,
                },
              ]}
              placeholderTextColor={theme.textMuted}
            />
            <Pressable
              onPress={handleSaveName}
              style={[styles.saveBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={[styles.saveBtnText, { color: theme.primaryText }]}>
                {t('common.save')}
              </Text>
            </Pressable>
          </View>

          <View style={styles.statsRow}>
            <View style={[styles.statBox, { backgroundColor: theme.surfaceMuted }]}>
              <Text style={[styles.statValue, { color: theme.primary }]}>{totalScore}</Text>
              <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                {t('profile.totalScore')}
              </Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: theme.surfaceMuted }]}>
              <Text style={[styles.statValue, { color: theme.accent }]}>{scores.length}</Text>
              <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                {t('profile.gamesPlayed')}
              </Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: theme.surfaceMuted }]}>
              <Text style={[styles.statValue, { color: theme.success }]}>
                {completedActivities}
              </Text>
              <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                {t('profile.activitiesDone')}
              </Text>
            </View>
          </View>
        </View>

        {/* Badges */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            {t('profile.badgesTitle')}
          </Text>
          <View style={styles.badgesGrid}>
            {badges.map((b) => (
              <View
                key={b.id}
                style={[
                  styles.badgeItem,
                  {
                    backgroundColor: b.unlocked ? theme.primarySoft : theme.surfaceMuted,
                    borderColor: b.unlocked ? theme.primary : theme.border,
                    opacity: b.unlocked ? 1 : 0.55,
                  },
                ]}
              >
                <Ionicons
                  name={b.icon}
                  size={20}
                  color={b.unlocked ? theme.primary : theme.textMuted}
                />
                <Text style={[styles.badgeLabel, { color: theme.text }]} numberOfLines={2}>
                  {b.label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Network & Sync Center */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              {t('profile.networkCenter')}
            </Text>
            <View
              style={[
                styles.syncTag,
                {
                  backgroundColor:
                    network.connectionTier === 'online'
                      ? theme.successSoft
                      : network.connectionTier === 'degraded'
                        ? theme.warningSoft
                        : theme.dangerSoft,
                },
              ]}
            >
              <Text
                style={[
                  styles.syncTagText,
                  {
                    color:
                      network.connectionTier === 'online'
                        ? theme.success
                        : network.connectionTier === 'degraded'
                          ? theme.warning
                          : theme.danger,
                  },
                ]}
              >
                {t(`common.${network.connectionTier}`)}
              </Text>
            </View>
          </View>

          <View style={[styles.infoPanel, { backgroundColor: theme.surfaceMuted }]}>
            <Text style={[styles.infoTitle, { color: theme.text }]}>
              {t('profile.deviceNetwork')}
            </Text>
            <Text style={[styles.infoLine, { color: theme.textSecondary }]}>
              {t('profile.networkType', { type: network.networkType })} •{' '}
              {t('profile.reachable', {
                value: network.internetReachable ? t('profile.yes') : t('profile.no'),
              })}
            </Text>
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchTextCol}>
              <Text style={[styles.switchTitle, { color: theme.text }]}>
                {t('profile.simulateOffline')}
              </Text>
              <Text style={[styles.switchDesc, { color: theme.textMuted }]}>
                {t('profile.simulateOfflineDesc')}
              </Text>
            </View>
            <Switch
              value={network.simulatedOffline}
              onValueChange={(val) => void setSimulatedOffline(val)}
              trackColor={{ false: theme.border, true: theme.danger }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchTextCol}>
              <Text style={[styles.switchTitle, { color: theme.text }]}>
                {t('profile.simulateDegraded')}
              </Text>
              <Text style={[styles.switchDesc, { color: theme.textMuted }]}>
                {t('profile.simulateDegradedDesc')}
              </Text>
            </View>
            <Switch
              value={network.simulatedDegraded}
              onValueChange={(val) => void setSimulatedDegraded(val)}
              trackColor={{ false: theme.border, true: theme.warning }}
              thumbColor="#FFFFFF"
            />
          </View>

          <Text style={[styles.metaLine, { color: theme.textSecondary }]}>
            {t('profile.pendingItems', { count: pendingSyncCount })}
          </Text>
          <Text style={[styles.metaLine, { color: theme.textMuted }]}>
            {t('profile.lastSync', {
              date: lastSyncAt ? new Date(lastSyncAt).toLocaleString() : t('profile.neverSynced'),
            })}
          </Text>

          {!network.effectiveOnline ? (
            <View style={[styles.warningBox, { backgroundColor: theme.warningSoft }]}>
              <Ionicons name="shield-checkmark" size={16} color={theme.warning} />
              <Text style={[styles.warningText, { color: theme.text }]}>
                {t('profile.syncOfflineBlocked')}
              </Text>
            </View>
          ) : null}

          <Pressable
            onPress={() => void handleSyncPress()}
            disabled={!network.effectiveOnline || syncing}
            style={[
              styles.syncBtn,
              {
                backgroundColor: network.effectiveOnline ? theme.primary : theme.surfaceMuted,
              },
            ]}
          >
            <Ionicons
              name="sync"
              size={17}
              color={network.effectiveOnline ? theme.primaryText : theme.textMuted}
            />
            <Text
              style={[
                styles.syncBtnText,
                {
                  color: network.effectiveOnline ? theme.primaryText : theme.textMuted,
                },
              ]}
            >
              {t('profile.syncNow')}
            </Text>
          </Pressable>
        </View>

        {/* Automations */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            {t('profile.automationTitle')}
          </Text>

          <View style={styles.switchRow}>
            <Text style={[styles.switchTitle, { color: theme.text, flex: 1 }]}>
              {t('profile.autoLanguageLabel')}
            </Text>
            <Switch
              value={autoLanguage}
              onValueChange={(val) => void setAutoLanguage(val)}
              trackColor={{ false: theme.border, true: theme.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <Text style={[styles.label, { color: theme.textSecondary }]}>
            {t('profile.themeModeLabel')}
          </Text>
          <View style={styles.segmentRow}>
            {themeOptions.map((opt) => {
              const active = opt.id === themeMode;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => void setThemeMode(opt.id)}
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor: active ? theme.primary : theme.surfaceMuted,
                      borderColor: active ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? theme.primaryText : theme.text },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Recent SQLite History */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            {t('profile.recentScoresTitle')}
          </Text>
          {scores.length === 0 ? (
            <Text style={[styles.emptyText, { color: theme.textMuted }]}>
              {t('profile.noHistory')}
            </Text>
          ) : (
            scores.slice(0, 10).map((s) => (
              <View
                key={s.id}
                style={[styles.historyRow, { borderBottomColor: theme.border }]}
              >
                <View style={styles.historyLeft}>
                  <Text style={[styles.historyGame, { color: theme.text }]}>
                    {s.gameType.toUpperCase()} • {s.score}/{s.maxScore} {t('common.points')}
                  </Text>
                  <Text style={[styles.historyDate, { color: theme.textMuted }]}>
                    {new Date(s.playedAt).toLocaleTimeString()}
                  </Text>
                </View>
                <View
                  style={[
                    styles.syncTag,
                    {
                      backgroundColor: s.synced ? theme.successSoft : theme.warningSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.syncTagText,
                      { color: s.synced ? theme.success : theme.warning },
                    ]}
                  >
                    {s.synced ? t('common.synced') : t('common.pendingSync')}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  headerTitle: {
    fontSize: 22,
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
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  nameRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    paddingHorizontal: 16,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  statBox: {
    flex: 1,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badgeItem: {
    width: '31%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    alignItems: 'center',
    gap: 6,
  },
  badgeLabel: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  infoPanel: {
    padding: 10,
    borderRadius: 12,
    gap: 3,
  },
  infoTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  infoLine: {
    fontSize: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  switchTextCol: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  switchDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  metaLine: {
    fontSize: 12,
    fontWeight: '600',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  syncBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 13,
    fontStyle: 'italic',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  historyLeft: {
    gap: 2,
  },
  historyGame: {
    fontSize: 13,
    fontWeight: '700',
  },
  historyDate: {
    fontSize: 11,
  },
  syncTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  syncTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
