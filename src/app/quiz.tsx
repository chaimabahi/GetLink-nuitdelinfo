import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useMission } from '@/context/MissionContext';
import { getQuizQuestions } from '@/db/database';
import type { QuizCategory, QuizQuestion } from '@/types/mission';

type CategoryFilter = 'all' | QuizCategory;

export default function QuizScreen() {
  const { t } = useTranslation();
  const { theme, language, saveScore } = useMission();

  const [category, setCategory] = useState<CategoryFilter>('all');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [finished, setFinished] = useState(false);

  const startedAtRef = useRef<number>(0);
  const [feedbackAnim] = useState(() => new Animated.Value(0));

  const startQuizRound = useCallback(async (cat: CategoryFilter) => {
    const list = await getQuizQuestions(cat);
    const shuffled = [...list].sort(() => Math.random() - 0.5).slice(0, 8);
    setQuestions(shuffled);
    setCurrentIndex(0);
    setSelectedOption(null);
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setFinished(false);
    startedAtRef.current = Date.now();
  }, []);

  useEffect(() => {
    let active = true;
    getQuizQuestions(category).then((list) => {
      if (!active) return;
      const shuffled = [...list].sort(() => Math.random() - 0.5).slice(0, 8);
      setQuestions(shuffled);
      setCurrentIndex(0);
      setSelectedOption(null);
      setScore(0);
      setCorrectCount(0);
      setStreak(0);
      setFinished(false);
      startedAtRef.current = Date.now();
    });
    return () => {
      active = false;
    };
  }, [category]);

  const currentQuestion = questions[currentIndex];
  const maxPossibleScore = useMemo(
    () => questions.reduce((acc, q) => acc + q.points, 0),
    [questions]
  );

  const handleSelectOption = (idx: number) => {
    if (selectedOption !== null || !currentQuestion) return;
    setSelectedOption(idx);

    const isCorrect = idx === currentQuestion.correctIndex;
    if (isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setCorrectCount((c) => c + 1);
      setScore((s) => s + currentQuestion.points + (nextStreak >= 3 ? 5 : 0));
    } else {
      setStreak(0);
    }

    feedbackAnim.setValue(0);
    Animated.spring(feedbackAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 80,
      friction: 10,
    }).start();
  };

  const handleNext = async () => {
    if (currentIndex + 1 >= questions.length) {
      setFinished(true);
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      await saveScore({
        gameType: 'quiz',
        score,
        maxScore: maxPossibleScore || 80,
        durationSec,
        metadata: { category, correctCount, total: questions.length },
      });
      return;
    }
    setCurrentIndex((i) => i + 1);
    setSelectedOption(null);
  };

  const categories: { id: CategoryFilter; label: string }[] = [
    { id: 'all', label: t('quiz.categories.all') },
    { id: 'absurd', label: t('quiz.categories.absurd') },
    { id: 'what_if', label: t('quiz.categories.what_if') },
    { id: 'travel_humor', label: t('quiz.categories.travel_humor') },
    { id: 'random', label: t('quiz.categories.random') },
  ];

  const accuracyPct = questions.length
    ? Math.round((correctCount / questions.length) * 100)
    : 0;
  const funRankKey =
    accuracyPct >= 75
      ? 'quiz.ranks.legend'
      : accuracyPct >= 40
        ? 'quiz.ranks.joker'
        : 'quiz.ranks.copilot';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={[styles.topTitle, { color: theme.text }]}>{t('quiz.title')}</Text>
        <View style={[styles.scorePill, { backgroundColor: theme.primarySoft }]}>
          <Text style={[styles.scorePillText, { color: theme.primary }]}>
            {score} {t('common.points')}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Passenger safety notice */}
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

        {/* Category selector */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catRow}
        >
          {categories.map((cat) => {
            const active = cat.id === category;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setCategory(cat.id)}
                style={[
                  styles.catChip,
                  {
                    backgroundColor: active ? theme.primary : theme.surface,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.catText,
                    { color: active ? theme.primaryText : theme.text },
                  ]}
                >
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {finished ? (
          <View
            style={[
              styles.resultCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={[styles.trophyCircle, { backgroundColor: theme.accentSoft }]}>
              <Ionicons name="trophy" size={42} color={theme.accent} />
            </View>
            <Text style={[styles.resultTitle, { color: theme.text }]}>
              {t('quiz.finishedTitle')}
            </Text>
            <View style={[styles.rankBadge, { backgroundColor: theme.primarySoft }]}>
              <Text style={[styles.rankBadgeText, { color: theme.primary }]}>
                {t(funRankKey)}
              </Text>
            </View>
            <Text style={[styles.resultSub, { color: theme.textSecondary }]}>
              {t('quiz.finishedSubtitle')}
            </Text>

            <View style={[styles.resultStats, { backgroundColor: theme.surfaceMuted }]}>
              <Text style={[styles.resultScore, { color: theme.primary }]}>
                {score} {t('common.points')}
              </Text>
              <Text style={[styles.resultAccuracy, { color: theme.textSecondary }]}>
                {t('quiz.accuracy', { percent: accuracyPct })}
              </Text>
            </View>

            <Pressable
              onPress={() => void startQuizRound(category)}
              style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>
                {t('quiz.playAgain')}
              </Text>
            </Pressable>
          </View>
        ) : currentQuestion ? (
          <>
            <View style={styles.progressMeta}>
              <Text style={[styles.progressText, { color: theme.textSecondary }]}>
                {t('quiz.questionProgress', {
                  current: currentIndex + 1,
                  total: questions.length,
                })}
              </Text>
              <Text style={[styles.streakText, { color: theme.accent }]}>
                {t('quiz.streak', { count: streak })}
              </Text>
            </View>

            <View style={[styles.progressBg, { backgroundColor: theme.surfaceMuted }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: theme.primary,
                    width: `${Math.round(((currentIndex + 1) / questions.length) * 100)}%`,
                  },
                ]}
              />
            </View>

            <View
              style={[
                styles.questionCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.questionText, { color: theme.text }]}>
                {language === 'fr' ? currentQuestion.questionFr : currentQuestion.questionEn}
              </Text>

              <View style={styles.optionsList}>
                {(language === 'fr'
                  ? currentQuestion.optionsFr
                  : currentQuestion.optionsEn
                ).map((option, idx) => {
                  const answered = selectedOption !== null;
                  const isSelected = selectedOption === idx;
                  const isCorrectOpt = idx === currentQuestion.correctIndex;

                  let bg = theme.surfaceMuted;
                  let border = theme.border;
                  let textColor = theme.text;

                  if (answered) {
                    if (isCorrectOpt) {
                      bg = theme.successSoft;
                      border = theme.success;
                      textColor = theme.success;
                    } else if (isSelected) {
                      bg = theme.dangerSoft;
                      border = theme.danger;
                      textColor = theme.danger;
                    }
                  }

                  return (
                    <Pressable
                      key={`${currentQuestion.id}_${idx}`}
                      onPress={() => handleSelectOption(idx)}
                      disabled={answered}
                      style={[
                        styles.optionBtn,
                        { backgroundColor: bg, borderColor: border },
                      ]}
                    >
                      <Text style={[styles.optionLabel, { color: textColor }]}>{option}</Text>
                      {answered && isCorrectOpt ? (
                        <Ionicons name="checkmark-circle" size={20} color={theme.success} />
                      ) : answered && isSelected ? (
                        <Ionicons name="close-circle" size={20} color={theme.danger} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {selectedOption !== null ? (
              <Animated.View
                style={[
                  styles.feedbackCard,
                  {
                    backgroundColor:
                      selectedOption === currentQuestion.correctIndex
                        ? theme.successSoft
                        : theme.warningSoft,
                    borderColor:
                      selectedOption === currentQuestion.correctIndex
                        ? theme.success
                        : theme.warning,
                    opacity: feedbackAnim,
                    transform: [
                      {
                        scale: feedbackAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.96, 1],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <Text style={[styles.feedbackTitle, { color: theme.text }]}>
                  {selectedOption === currentQuestion.correctIndex
                    ? t('quiz.correct')
                    : t('quiz.incorrect')}
                </Text>
                <Text style={[styles.feedbackBody, { color: theme.textSecondary }]}>
                  {language === 'fr'
                    ? currentQuestion.explanationFr
                    : currentQuestion.explanationEn}
                </Text>

                <Pressable
                  onPress={() => void handleNext()}
                  style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
                >
                  <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>
                    {currentIndex + 1 >= questions.length
                      ? t('quiz.seeResult')
                      : t('quiz.nextQuestion')}
                  </Text>
                </Pressable>
              </Animated.View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    padding: 4,
  },
  topTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  scorePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  scorePillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  catRow: {
    flexDirection: 'row',
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  catText: {
    fontSize: 12,
    fontWeight: '700',
  },
  progressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressText: {
    fontSize: 13,
    fontWeight: '700',
  },
  streakText: {
    fontSize: 13,
    fontWeight: '800',
  },
  progressBg: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  questionCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    gap: 16,
  },
  questionText: {
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 25,
  },
  optionsList: {
    gap: 10,
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 10,
  },
  optionLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  feedbackCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    gap: 10,
  },
  feedbackTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  feedbackBody: {
    fontSize: 13,
    lineHeight: 19,
  },
  primaryBtn: {
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  resultCard: {
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  trophyCircle: {
    width: 78,
    height: 78,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTitle: {
    fontSize: 21,
    fontWeight: '800',
    textAlign: 'center',
  },
  resultSub: {
    fontSize: 13,
    textAlign: 'center',
  },
  resultStats: {
    width: '100%',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    gap: 4,
  },
  resultScore: {
    fontSize: 24,
    fontWeight: '900',
  },
  resultAccuracy: {
    fontSize: 13,
    fontWeight: '700',
  },
  rankBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  rankBadgeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  safetyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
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
