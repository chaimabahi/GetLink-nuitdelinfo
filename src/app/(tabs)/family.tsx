import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { MissionHeader } from '@/components/MissionHeader';
import { useMission } from '@/context/MissionContext';
import type { ActivityType } from '@/types/mission';

type FilterType = 'all' | ActivityType;

function formatDuration(sec: number): string {
  if (sec >= 60) {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return rem > 0 ? `${mins} min ${rem} s` : `${mins} min`;
  }
  return `${sec} s`;
}

export default function FamilyActivitiesScreen() {
  const { t } = useTranslation();
  const { theme, language, activities, toggleActivityDone } = useMission();
  const [filter, setFilter] = useState<FilterType>('all');
  const [revealedClues, setRevealedClues] = useState<Record<string, boolean>>({});
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const completedCount = useMemo(
    () => activities.filter((a) => a.completed).length,
    [activities]
  );

  const filtered = useMemo(() => {
    if (filter === 'all') return activities;
    return activities.filter((a) => a.type === filter);
  }, [activities, filter]);

  const activeChallenge = useMemo(() => {
    const pool = filtered.length > 0 ? filtered : activities;
    if (pool.length === 0) return null;
    return pool[spotlightIndex % pool.length];
  }, [activities, filtered, spotlightIndex]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null || prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const handleNextChallenge = () => {
    setTimerRunning(false);
    setSecondsLeft(null);
    setSpotlightIndex((prev) => prev + 1);
  };

  const handleToggleTimer = () => {
    if (!activeChallenge) return;
    if (timerRunning) {
      setTimerRunning(false);
      return;
    }
    setSecondsLeft((prev) =>
      prev === null || prev === 0 ? activeChallenge.durationSec : prev
    );
    setTimerRunning(true);
  };

  const handleSelectFilter = (nextFilter: FilterType) => {
    setFilter(nextFilter);
    setTimerRunning(false);
    setSecondsLeft(null);
    setSpotlightIndex(0);
  };

  const filters: { id: FilterType; label: string }[] = [
    { id: 'all', label: t('family.filters.all') },
    { id: 'laugh', label: t('family.filters.laugh') },
    { id: 'voice', label: t('family.filters.voice') },
    { id: 'story', label: t('family.filters.story') },
    { id: 'observation', label: t('family.filters.observation') },
  ];

  const getActivityIcon = (type: ActivityType): keyof typeof Ionicons.glyphMap => {
    switch (type) {
      case 'laugh':
        return 'happy';
      case 'voice':
        return 'mic';
      case 'story':
        return 'chatbubbles';
      case 'observation':
        return 'eye';
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <MissionHeader />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>{t('family.title')}</Text>
        <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
          {t('family.subtitle')}
        </Text>

        {/* Passenger-only safety notice */}
        <View
          style={[
            styles.safetyBanner,
            { backgroundColor: theme.warningSoft, borderColor: theme.warning },
          ]}
        >
          <Ionicons name="shield-checkmark" size={18} color={theme.warning} />
          <Text style={[styles.safetyText, { color: theme.text }]}>
            {t('family.passengerSafety')}
          </Text>
        </View>

        {/* Quick access to the other Pause en famille activities */}
        <View style={styles.quickNavRow}>
          <Pressable
            onPress={() => router.push('/quiz')}
            style={[
              styles.quickNavBtn,
              { backgroundColor: theme.primarySoft, borderColor: theme.primary },
            ]}
          >
            <Ionicons name="happy" size={16} color={theme.primary} />
            <Text style={[styles.quickNavText, { color: theme.primary }]} numberOfLines={1}>
              {t('family.openQuiz')}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/memory')}
            style={[
              styles.quickNavBtn,
              { backgroundColor: theme.accentSoft, borderColor: theme.accent },
            ]}
          >
            <Ionicons name="grid" size={16} color={theme.accent} />
            <Text style={[styles.quickNavText, { color: theme.text }]} numberOfLines={1}>
              {t('family.openMemory')}
            </Text>
          </Pressable>
        </View>

        {/* Active IRL Challenge Spotlight */}
        {activeChallenge ? (
          <View
            style={[
              styles.spotlightCard,
              { backgroundColor: theme.surface, borderColor: theme.primary },
            ]}
          >
            <View style={styles.cardHeader}>
              <View style={[styles.typeBadge, { backgroundColor: theme.primarySoft }]}>
                <Ionicons
                  name={getActivityIcon(activeChallenge.type)}
                  size={15}
                  color={theme.primary}
                />
                <Text style={[styles.typeText, { color: theme.primary }]}>
                  {t('family.spotlightTitle')}
                </Text>
              </View>
              <View style={[styles.durationPill, { backgroundColor: theme.surfaceMuted }]}>
                <Ionicons name="time-outline" size={13} color={theme.textSecondary} />
                <Text style={[styles.durationText, { color: theme.text }]}>
                  {formatDuration(secondsLeft ?? activeChallenge.durationSec)}
                </Text>
              </View>
            </View>

            <Text style={[styles.spotlightTitle, { color: theme.text }]}>
              {language === 'fr' ? activeChallenge.titleFr : activeChallenge.titleEn}
            </Text>
            <Text style={[styles.cardDesc, { color: theme.textSecondary }]}>
              {language === 'fr' ? activeChallenge.descriptionFr : activeChallenge.descriptionEn}
            </Text>

            <View style={[styles.objectiveBox, { backgroundColor: theme.accentSoft }]}>
              <Ionicons name="sparkles" size={15} color={theme.accent} />
              <Text style={[styles.objectiveText, { color: theme.text }]}>
                {t('family.objectiveLabel')}{' '}
                {language === 'fr' ? activeChallenge.clueFr : activeChallenge.clueEn}
              </Text>
            </View>

            <View style={styles.spotlightActions}>
              <Pressable
                onPress={handleToggleTimer}
                style={[
                  styles.timerBtn,
                  {
                    backgroundColor: timerRunning ? theme.warningSoft : theme.surfaceMuted,
                    borderColor: timerRunning ? theme.warning : theme.border,
                  },
                ]}
              >
                <Ionicons
                  name={timerRunning ? 'pause' : 'timer-outline'}
                  size={15}
                  color={timerRunning ? theme.warning : theme.primary}
                />
                <Text
                  style={[
                    styles.clueBtnText,
                    { color: timerRunning ? theme.warning : theme.primary },
                  ]}
                >
                  {timerRunning
                    ? `${t('family.stopTimer')} (${secondsLeft ?? 0} s)`
                    : t('family.startTimer')}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleNextChallenge}
                style={[styles.nextBtn, { backgroundColor: theme.primary }]}
              >
                <Ionicons name="shuffle" size={15} color={theme.primaryText} />
                <Text style={[styles.doneBtnText, { color: theme.primaryText }]}>
                  {t('family.nextChallenge')}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Progress Bar */}
        <View
          style={[
            styles.progressCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.progressHeader}>
            <Text style={[styles.progressLabel, { color: theme.text }]}>
              {t('family.progress', { done: completedCount, total: activities.length })}
            </Text>
            <Text style={[styles.progressPct, { color: theme.primary }]}>
              {activities.length > 0
                ? Math.round((completedCount / activities.length) * 100)
                : 0}
              %
            </Text>
          </View>
          <View style={[styles.track, { backgroundColor: theme.surfaceMuted }]}>
            <View
              style={[
                styles.trackFill,
                {
                  backgroundColor: theme.success,
                  width:
                    activities.length > 0
                      ? `${Math.round((completedCount / activities.length) * 100)}%`
                      : '0%',
                },
              ]}
            />
          </View>
        </View>

        {/* Category Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {filters.map((f) => {
            const active = f.id === filter;
            return (
              <Pressable
                key={f.id}
                onPress={() => handleSelectFilter(f.id)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? theme.primary : theme.surface,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? theme.primaryText : theme.text },
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Activity Cards */}
        {filtered.map((item) => {
          const isClueOpen = Boolean(revealedClues[item.id]);
          const title = language === 'fr' ? item.titleFr : item.titleEn;
          const desc = language === 'fr' ? item.descriptionFr : item.descriptionEn;
          const clue = language === 'fr' ? item.clueFr : item.clueEn;

          return (
            <View
              key={item.id}
              style={[
                styles.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: item.completed ? theme.success : theme.border,
                },
              ]}
            >
              <View style={styles.cardHeader}>
                <View
                  style={[
                    styles.typeBadge,
                    {
                      backgroundColor: item.completed
                        ? theme.successSoft
                        : theme.primarySoft,
                    },
                  ]}
                >
                  <Ionicons
                    name={getActivityIcon(item.type)}
                    size={16}
                    color={item.completed ? theme.success : theme.primary}
                  />
                  <Text
                    style={[
                      styles.typeText,
                      { color: item.completed ? theme.success : theme.primary },
                    ]}
                  >
                    {t(`family.filters.${item.type}`)}
                  </Text>
                </View>

                <View style={styles.metaBadges}>
                  <View style={[styles.durationPill, { backgroundColor: theme.surfaceMuted }]}>
                    <Ionicons name="time-outline" size={12} color={theme.textSecondary} />
                    <Text style={[styles.ageBadge, { color: theme.textSecondary }]}>
                      {formatDuration(item.durationSec)}
                    </Text>
                  </View>
                  <View style={[styles.pointsPill, { backgroundColor: theme.accentSoft }]}>
                    <Text style={[styles.pointsText, { color: theme.text }]}>
                      +{item.points} {t('common.xp')}
                    </Text>
                  </View>
                </View>
              </View>

              <Text style={[styles.cardTitle, { color: theme.text }]}>{title}</Text>
              <Text style={[styles.cardDesc, { color: theme.textSecondary }]}>{desc}</Text>

              {isClueOpen ? (
                <View style={[styles.clueBox, { backgroundColor: theme.surfaceMuted }]}>
                  <Ionicons name="information-circle" size={16} color={theme.primary} />
                  <Text style={[styles.clueText, { color: theme.textSecondary }]}>{clue}</Text>
                </View>
              ) : null}

              <View style={styles.actionsRow}>
                <Pressable
                  onPress={() =>
                    setRevealedClues((prev) => ({
                      ...prev,
                      [item.id]: !prev[item.id],
                    }))
                  }
                  style={[
                    styles.clueBtn,
                    { backgroundColor: theme.surfaceMuted, borderColor: theme.border },
                  ]}
                >
                  <Ionicons name="bulb-outline" size={15} color={theme.primary} />
                  <Text style={[styles.clueBtnText, { color: theme.primary }]}>
                    {isClueOpen ? t('family.hideClue') : t('family.showClue')}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => void toggleActivityDone(item.id, !item.completed)}
                  style={[
                    styles.doneBtn,
                    {
                      backgroundColor: item.completed ? theme.success : theme.primary,
                    },
                  ]}
                >
                  <Ionicons
                    name={item.completed ? 'checkmark-circle' : 'checkbox-outline'}
                    size={16}
                    color={theme.primaryText}
                  />
                  <Text style={[styles.doneBtnText, { color: theme.primaryText }]}>
                    {item.completed ? t('family.completed') : t('family.markDone')}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 12,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 13,
    lineHeight: 19,
  },
  progressCard: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  progressPct: {
    fontSize: 14,
    fontWeight: '800',
  },
  track: {
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 999,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  typeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  metaBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ageBadge: {
    fontSize: 11,
    fontWeight: '600',
  },
  pointsPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pointsText: {
    fontSize: 11,
    fontWeight: '800',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  cardDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  clueBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: 10,
  },
  clueText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  clueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  clueBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  doneBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
  },
  doneBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  safetyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  safetyText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  quickNavRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickNavBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  quickNavText: {
    fontSize: 12,
    fontWeight: '800',
  },
  spotlightCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    gap: 10,
  },
  spotlightTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  durationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  durationText: {
    fontSize: 11,
    fontWeight: '800',
  },
  objectiveBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    padding: 10,
    borderRadius: 10,
  },
  objectiveText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  spotlightActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  timerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  nextBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
});
