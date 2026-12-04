import React, { useEffect, useState } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { CROSSING_STAGES } from '@/constants/crossing';
import { useMission } from '@/context/MissionContext';

interface TunnelProgressTrackProps {
  progressRatio: number;
  compact?: boolean;
}

export function TunnelProgressTrack({ progressRatio, compact = false }: TunnelProgressTrackProps) {
  const { t } = useTranslation();
  const { theme, currentStageId } = useMission();

  const [progressAnim] = useState(() => new Animated.Value(progressRatio));

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progressRatio,
      duration: 350,
      useNativeDriver: false,
    }).start();
  }, [progressRatio, progressAnim]);

  const widthInterpolated = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.container}>
      <View style={[styles.trackBg, { backgroundColor: theme.surfaceMuted }]}>
        <Animated.View
          style={[
            styles.trackFill,
            { backgroundColor: theme.primary, width: widthInterpolated },
          ]}
        />
      </View>

      {!compact ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.stagesRow}
        >
          {CROSSING_STAGES.map((stage) => {
            const active = stage.id === currentStageId;
            const autoBadge =
              stage.autoLanguage === 'en'
                ? 'EN'
                : stage.autoLanguage === 'fr'
                  ? 'FR'
                  : stage.autoDarkMode
                    ? '🌙'
                    : '☀️';

            return (
              <View
                key={stage.id}
                style={[
                  styles.stageChip,
                  {
                    backgroundColor: active ? theme.primary : theme.surfaceMuted,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Ionicons
                  name={stage.icon as keyof typeof Ionicons.glyphMap}
                  size={14}
                  color={active ? theme.primaryText : theme.primary}
                />
                <Text
                  style={[
                    styles.stageLabel,
                    { color: active ? theme.primaryText : theme.text },
                  ]}
                >
                  {t(`stages.${stage.id}.short`)}
                </Text>
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor: active
                        ? 'rgba(255,255,255,0.22)'
                        : theme.surface,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      { color: active ? theme.primaryText : theme.textSecondary },
                    ]}
                  >
                    {autoBadge}
                  </Text>
                </View>
              </View>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
  },
  trackBg: {
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 999,
  },
  stagesRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 12,
    paddingBottom: 4,
  },
  stageChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  stageLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
});
