import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { MissionHeader } from '@/components/MissionHeader';
import { useMission } from '@/context/MissionContext';
import type { GameType } from '@/types/mission';

export default function GamesHubScreen() {
  const { t } = useTranslation();
  const { theme, scores, activities } = useMission();

  const bestScores = useMemo(() => {
    const map: Record<GameType, number | null> = {
      quiz: null,
      memory: null,
      shuttle_pilot: null,
    };
    for (const s of scores) {
      const currentBest = map[s.gameType];
      if (currentBest === null || s.score > currentBest) {
        map[s.gameType] = s.score;
      }
    }
    return map;
  }, [scores]);

  const completedChallenges = useMemo(
    () => activities.filter((a) => a.completed).length,
    [activities]
  );

  const cards = [
    {
      id: 'quiz' as const,
      route: '/quiz' as const,
      icon: 'happy' as const,
      color: theme.primary,
      soft: theme.primarySoft,
      title: t('games.quizCardTitle'),
      desc: t('games.quizCardDesc'),
      meta: t('games.quizCardMeta'),
      footerLabel:
        bestScores.quiz !== null
          ? t('games.bestScore', { score: `${bestScores.quiz} ${t('common.points')}` })
          : t('games.noScoreYet'),
    },
    {
      id: 'memory' as const,
      route: '/memory' as const,
      icon: 'grid' as const,
      color: theme.accent,
      soft: theme.accentSoft,
      title: t('games.memoryCardTitle'),
      desc: t('games.memoryCardDesc'),
      meta: t('games.memoryCardMeta'),
      footerLabel:
        bestScores.memory !== null
          ? t('games.bestScore', { score: `${bestScores.memory} ${t('common.points')}` })
          : t('games.noScoreYet'),
    },
    {
      id: 'irl_challenges' as const,
      route: '/(tabs)/family' as const,
      icon: 'car-sport' as const,
      color: theme.warning,
      soft: theme.warningSoft,
      title: t('games.irlCardTitle'),
      desc: t('games.irlCardDesc'),
      meta: t('games.irlCardMeta'),
      footerLabel: t('games.irlProgressBadge', {
        done: completedChallenges,
        total: activities.length,
      }),
    },
    {
      id: 'shuttle_pilot' as const,
      route: '/shuttle-pilot' as const,
      icon: 'speedometer' as const,
      color: theme.success,
      soft: theme.successSoft,
      title: t('games.pilotCardTitle'),
      desc: t('games.pilotCardDesc'),
      meta: t('games.pilotCardMeta'),
      footerLabel:
        bestScores.shuttle_pilot !== null
          ? t('games.bestScore', { score: `${bestScores.shuttle_pilot} ${t('common.points')}` })
          : t('games.noScoreYet'),
    },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <MissionHeader />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>
          {t('games.headerTitle')}
        </Text>
        <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
          {t('games.headerSubtitle')}
        </Text>

        <View
          style={[
            styles.safetyBanner,
            { backgroundColor: theme.warningSoft, borderColor: theme.warning },
          ]}
        >
          <Ionicons name="shield-checkmark" size={16} color={theme.warning} />
          <Text style={[styles.safetyText, { color: theme.text }]}>
            {t('family.passengerSafety')}
          </Text>
        </View>

        {cards.map((card) => (
          <Pressable
            key={card.id}
            onPress={() => router.push(card.route)}
            style={[
              styles.gameCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.cardTop}>
              <View style={[styles.iconBox, { backgroundColor: card.soft }]}>
                <Ionicons name={card.icon} size={28} color={card.color} />
              </View>
              <View style={styles.cardInfo}>
                <Text style={[styles.cardTitle, { color: theme.text }]}>{card.title}</Text>
                <Text style={[styles.cardMeta, { color: card.color }]}>{card.meta}</Text>
              </View>
            </View>

            <Text style={[styles.cardDesc, { color: theme.textSecondary }]}>{card.desc}</Text>

            <View style={styles.cardFooter}>
              <View style={[styles.scoreBadge, { backgroundColor: theme.surfaceMuted }]}>
                <Ionicons name="trophy" size={14} color={theme.accent} />
                <Text style={[styles.scoreText, { color: theme.text }]}>
                  {card.footerLabel}
                </Text>
              </View>

              <View style={[styles.playPill, { backgroundColor: card.color }]}>
                <Text style={[styles.playText, { color: '#FFFFFF' }]}>
                  {t('games.playNow')}
                </Text>
                <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
              </View>
            </View>
          </Pressable>
        ))}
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
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 4,
  },
  gameCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    gap: 12,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    flex: 1,
    gap: 3,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  cardMeta: {
    fontSize: 12,
    fontWeight: '700',
  },
  cardDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  scoreText: {
    fontSize: 12,
    fontWeight: '700',
  },
  playPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  playText: {
    fontSize: 13,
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
    lineHeight: 16,
  },
});
