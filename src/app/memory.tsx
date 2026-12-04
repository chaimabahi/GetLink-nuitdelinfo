import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useMission } from '@/context/MissionContext';

interface CardSymbol {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  labelFr: string;
  labelEn: string;
  color: string;
}

const SYMBOLS: CardSymbol[] = [
  { key: 'shuttle', icon: 'subway', labelFr: 'Shuttle', labelEn: 'Shuttle', color: '#006E8C' },
  { key: 'car', icon: 'car-sport', labelFr: 'Auto', labelEn: 'Car', color: '#2563EB' },
  { key: 'sea', icon: 'water', labelFr: 'Manche', labelEn: 'Channel', color: '#0EA5E9' },
  { key: 'fish', icon: 'fish', labelFr: 'Faune', labelEn: 'Marine', color: '#14B8A6' },
  { key: 'compass', icon: 'compass', labelFr: 'Cap UK', labelEn: 'Compass', color: '#D97706' },
  { key: 'shield', icon: 'shield-checkmark', labelFr: 'Sécurité', labelEn: 'Safety', color: '#16A34A' },
  { key: 'bolt', icon: 'flash', labelFr: '25 kV', labelEn: 'Electric', color: '#EAB308' },
  { key: 'flag', icon: 'flag', labelFr: 'FR / UK', labelEn: 'FR / UK', color: '#DC2626' },
];

interface DeckCard {
  uid: string;
  symbolKey: string;
  icon: keyof typeof Ionicons.glyphMap;
  labelFr: string;
  labelEn: string;
  color: string;
  matched: boolean;
}

function buildDeck(pairCount: 6 | 8): DeckCard[] {
  const chosen = SYMBOLS.slice(0, pairCount);
  const doubled = [...chosen, ...chosen].map((item, idx) => ({
    uid: `${item.key}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    symbolKey: item.key,
    icon: item.icon,
    labelFr: item.labelFr,
    labelEn: item.labelEn,
    color: item.color,
    matched: false,
  }));
  return doubled.sort(() => Math.random() - 0.5);
}

export default function MemoryGameScreen() {
  const { t } = useTranslation();
  const { theme, language, saveScore } = useMission();

  const [pairCount, setPairCount] = useState<6 | 8>(6);
  const [deck, setDeck] = useState<DeckCard[]>(() => buildDeck(6));
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [locked, setLocked] = useState(false);
  const [won, setWon] = useState(false);

  const startNewGame = useCallback((pairs: 6 | 8) => {
    setPairCount(pairs);
    setDeck(buildDeck(pairs));
    setFlippedIndices([]);
    setMoves(0);
    setElapsedSec(0);
    setIsRunning(false);
    setLocked(false);
    setWon(false);
  }, []);

  useEffect(() => {
    if (!isRunning || won) return;
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRunning, won]);

  const handleCardPress = (index: number) => {
    if (locked || won) return;
    if (flippedIndices.includes(index) || deck[index].matched) return;

    if (!isRunning) {
      setIsRunning(true);
    }

    const nextFlipped = [...flippedIndices, index];
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [firstIdx, secondIdx] = nextFlipped;
      const firstCard = deck[firstIdx];
      const secondCard = deck[secondIdx];

      if (firstCard.symbolKey === secondCard.symbolKey) {
        const updated = deck.map((card, i) =>
          i === firstIdx || i === secondIdx ? { ...card, matched: true } : card
        );
        setDeck(updated);
        setFlippedIndices([]);

        if (updated.every((c) => c.matched)) {
          setWon(true);
          setIsRunning(false);
          const totalMoves = moves + 1;
          const computedScore = Math.max(
            20,
            pairCount * 20 - Math.max(0, totalMoves - pairCount) * 4
          );
          void saveScore({
            gameType: 'memory',
            score: computedScore,
            maxScore: pairCount * 20,
            durationSec: Math.max(1, elapsedSec),
            metadata: { pairCount, moves: totalMoves },
          });
        }
      } else {
        setLocked(true);
        setTimeout(() => {
          setFlippedIndices([]);
          setLocked(false);
        }, 700);
      }
    }
  };

  const matchedPairs = deck.filter((c) => c.matched).length / 2;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={[styles.topTitle, { color: theme.text }]}>{t('memory.title')}</Text>
        <Pressable onPress={() => startNewGame(pairCount)} style={styles.backBtn}>
          <Ionicons name="refresh" size={21} color={theme.primary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.levelRow}>
          <Pressable
            onPress={() => startNewGame(6)}
            style={[
              styles.levelChip,
              {
                backgroundColor: pairCount === 6 ? theme.primary : theme.surface,
                borderColor: pairCount === 6 ? theme.primary : theme.border,
              },
            ]}
          >
            <Text
              style={[
                styles.levelText,
                { color: pairCount === 6 ? theme.primaryText : theme.text },
              ]}
            >
              {t('memory.grid12')}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => startNewGame(8)}
            style={[
              styles.levelChip,
              {
                backgroundColor: pairCount === 8 ? theme.primary : theme.surface,
                borderColor: pairCount === 8 ? theme.primary : theme.border,
              },
            ]}
          >
            <Text
              style={[
                styles.levelText,
                { color: pairCount === 8 ? theme.primaryText : theme.text },
              ]}
            >
              {t('memory.grid16')}
            </Text>
          </Pressable>
        </View>

        <View style={styles.statsBar}>
          <View style={[styles.statBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.statLabel, { color: theme.textMuted }]}>{t('memory.moves')}</Text>
            <Text style={[styles.statVal, { color: theme.text }]}>{moves}</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.statLabel, { color: theme.textMuted }]}>{t('memory.pairs')}</Text>
            <Text style={[styles.statVal, { color: theme.primary }]}>
              {matchedPairs} / {pairCount}
            </Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.statLabel, { color: theme.textMuted }]}>{t('memory.time')}</Text>
            <Text style={[styles.statVal, { color: theme.accent }]}>{elapsedSec}s</Text>
          </View>
        </View>

        <View style={styles.grid}>
          {deck.map((card, index) => {
            const isRevealed = flippedIndices.includes(index) || card.matched;
            return (
              <Pressable
                key={card.uid}
                onPress={() => handleCardPress(index)}
                style={[
                  styles.cardTile,
                  {
                    backgroundColor: isRevealed ? theme.surface : theme.primary,
                    borderColor: card.matched ? theme.success : theme.border,
                  },
                ]}
              >
                {isRevealed ? (
                  <>
                    <Ionicons name={card.icon} size={26} color={card.color} />
                    <Text style={[styles.cardLabel, { color: theme.text }]}>
                      {language === 'fr' ? card.labelFr : card.labelEn}
                    </Text>
                  </>
                ) : (
                  <Ionicons name="subway-outline" size={24} color={theme.primaryText} />
                )}
              </Pressable>
            );
          })}
        </View>

        {won ? (
          <View
            style={[
              styles.victoryCard,
              { backgroundColor: theme.successSoft, borderColor: theme.success },
            ]}
          >
            <Ionicons name="trophy" size={32} color={theme.success} />
            <Text style={[styles.victoryTitle, { color: theme.text }]}>
              {t('memory.victoryTitle')}
            </Text>
            <Text style={[styles.victoryDesc, { color: theme.textSecondary }]}>
              {t('memory.victoryDesc', { moves, time: elapsedSec })}
            </Text>
            <Pressable
              onPress={() => startNewGame(pairCount)}
              style={[styles.replayBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={[styles.replayBtnText, { color: theme.primaryText }]}>
                {t('memory.newGame')}
              </Text>
            </Pressable>
          </View>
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
  backBtn: { padding: 4 },
  topTitle: { fontSize: 17, fontWeight: '800' },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  levelRow: {
    flexDirection: 'row',
    gap: 10,
  },
  levelChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  levelText: { fontSize: 13, fontWeight: '700' },
  statsBar: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  statLabel: { fontSize: 11, fontWeight: '600' },
  statVal: { fontSize: 17, fontWeight: '800' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  cardTile: {
    width: '22.8%',
    aspectRatio: 0.9,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: 4,
  },
  cardLabel: {
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  victoryCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 8,
  },
  victoryTitle: { fontSize: 18, fontWeight: '800' },
  victoryDesc: { fontSize: 13, textAlign: 'center' },
  replayBtn: {
    marginTop: 4,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  replayBtnText: { fontSize: 14, fontWeight: '800' },
});
