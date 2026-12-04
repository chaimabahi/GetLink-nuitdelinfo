import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useMission } from '@/context/MissionContext';

type SignalKind = 'green' | 'bonus' | 'red' | 'empty';

interface SignalCell {
  kind: SignalCellKind;
}
type SignalCellKind = SignalKind;

const GRID_SIZE = 9;
const ROUND_SECONDS = 30;

export default function ShuttlePilotScreen() {
  const { t } = useTranslation();
  const { theme, saveScore } = useMission();

  const [cells, setCells] = useState<SignalCell[]>(() =>
    Array.from({ length: GRID_SIZE }, () => ({ kind: 'empty' }))
  );
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [feedback, setFeedback] = useState<string>('');
  const scoreRef = useRef(0);

  const spawnSignals = useCallback(() => {
    const next: SignalCell[] = Array.from({ length: GRID_SIZE }, () => ({ kind: 'empty' }));
    const activeIndices = new Set<number>();
    while (activeIndices.size < 3) {
      activeIndices.add(Math.floor(Math.random() * GRID_SIZE));
    }
    let idxCounter = 0;
    for (const idx of activeIndices) {
      if (idxCounter === 0) {
        next[idx] = { kind: Math.random() < 0.25 ? 'bonus' : 'green' };
      } else if (idxCounter === 1) {
        next[idx] = { kind: 'green' };
      } else {
        next[idx] = { kind: Math.random() < 0.6 ? 'red' : 'empty' };
      }
      idxCounter += 1;
    }
    setCells(next);
  }, []);

  const startGame = () => {
    scoreRef.current = 0;
    setScore(0);
    setTimeLeft(ROUND_SECONDS);
    setFinished(false);
    setFeedback('');
    setPlaying(true);
    spawnSignals();
  };

  useEffect(() => {
    if (!playing) return;

    const countdown = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPlaying(false);
          setFinished(true);
          setCells(Array.from({ length: GRID_SIZE }, () => ({ kind: 'empty' })));
          void saveScore({
            gameType: 'shuttle_pilot',
            score: Math.max(0, scoreRef.current),
            maxScore: 200,
            durationSec: ROUND_SECONDS,
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const spawner = setInterval(() => {
      spawnSignals();
    }, 850);

    return () => {
      clearInterval(countdown);
      clearInterval(spawner);
    };
  }, [playing, spawnSignals, saveScore]);

  const handleCellTap = (index: number) => {
    if (!playing) return;
    const cell = cells[index];
    if (cell.kind === 'empty') return;

    let delta = 0;
    if (cell.kind === 'green') {
      delta = 10;
      setFeedback(t('pilot.greenSignal'));
    } else if (cell.kind === 'bonus') {
      delta = 25;
      setFeedback(t('pilot.bonusSignal'));
    } else if (cell.kind === 'red') {
      delta = -15;
      setFeedback(t('pilot.redSignal'));
    }

    const updatedScore = Math.max(0, scoreRef.current + delta);
    scoreRef.current = updatedScore;
    setScore(updatedScore);

    setCells((prev) =>
      prev.map((c, i) => (i === index ? { kind: 'empty' } : c))
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={[styles.topTitle, { color: theme.text }]}>{t('pilot.title')}</Text>
        <View style={{ width: 30 }} />
      </View>

      <View style={styles.content}>
        <View
          style={[
            styles.infoCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.instructions, { color: theme.textSecondary }]}>
            {t('pilot.instructions')}
          </Text>
          <View style={styles.hudRow}>
            <View style={[styles.hudBox, { backgroundColor: theme.primarySoft }]}>
              <Text style={[styles.hudLabel, { color: theme.primary }]}>{t('pilot.score')}</Text>
              <Text style={[styles.hudValue, { color: theme.text }]}>{score}</Text>
            </View>
            <View style={[styles.hudBox, { backgroundColor: theme.accentSoft }]}>
              <Text style={[styles.hudLabel, { color: theme.accent }]}>{t('pilot.timeLeft')}</Text>
              <Text style={[styles.hudValue, { color: theme.text }]}>{timeLeft}s</Text>
            </View>
          </View>
          {feedback ? (
            <Text style={[styles.feedbackText, { color: theme.primary }]}>{feedback}</Text>
          ) : null}
        </View>

        <View style={styles.board}>
          {cells.map((cell, idx) => {
            const bg =
              cell.kind === 'green'
                ? theme.successSoft
                : cell.kind === 'bonus'
                  ? theme.accentSoft
                  : cell.kind === 'red'
                    ? theme.dangerSoft
                    : theme.surface;

            const border =
              cell.kind === 'green'
                ? theme.success
                : cell.kind === 'bonus'
                  ? theme.accent
                  : cell.kind === 'red'
                    ? theme.danger
                    : theme.border;

            return (
              <Pressable
                key={idx}
                onPress={() => handleCellTap(idx)}
                style={[styles.cell, { backgroundColor: bg, borderColor: border }]}
              >
                {cell.kind === 'green' ? (
                  <Ionicons name="checkmark-circle" size={34} color={theme.success} />
                ) : cell.kind === 'bonus' ? (
                  <Ionicons name="flash" size={34} color={theme.accent} />
                ) : cell.kind === 'red' ? (
                  <Ionicons name="warning" size={34} color={theme.danger} />
                ) : (
                  <Ionicons name="remove" size={22} color={theme.border} />
                )}
              </Pressable>
            );
          })}
        </View>

        {!playing ? (
          <View
            style={[
              styles.bottomBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {finished ? (
              <>
                <Text style={[styles.doneTitle, { color: theme.text }]}>
                  {t('pilot.finishedTitle')} ({score} {t('common.points')})
                </Text>
                <Text style={[styles.doneSub, { color: theme.textSecondary }]}>
                  {t('pilot.finishedDesc')}
                </Text>
              </>
            ) : null}
            <Pressable
              onPress={startGame}
              style={[styles.startBtn, { backgroundColor: theme.primary }]}
            >
              <Ionicons name="play" size={18} color={theme.primaryText} />
              <Text style={[styles.startBtnText, { color: theme.primaryText }]}>
                {finished ? t('common.retry') : t('pilot.start')}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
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
  backBtn: { padding: 4 },
  topTitle: { fontSize: 17, fontWeight: '800' },
  content: {
    flex: 1,
    padding: 16,
    gap: 14,
  },
  infoCard: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  instructions: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  hudRow: {
    flexDirection: 'row',
    gap: 10,
  },
  hudBox: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  hudLabel: { fontSize: 11, fontWeight: '700' },
  hudValue: { fontSize: 20, fontWeight: '900' },
  feedbackText: {
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  board: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  cell: {
    width: '31%',
    aspectRatio: 1,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBox: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    gap: 8,
    alignItems: 'center',
  },
  doneTitle: { fontSize: 16, fontWeight: '800' },
  doneSub: { fontSize: 12 },
  startBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  startBtnText: { fontSize: 14, fontWeight: '800' },
});
