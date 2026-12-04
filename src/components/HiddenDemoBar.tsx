import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useMission } from '@/context/MissionContext';
import { DEMO_STEPS } from '@/services/demoSimulation';

/**
 * Compact demonstration control bar rendered ONLY when the hidden demo mode
 * is unlocked via 5 taps on the app logo. Uses the existing app interface
 * without modifying real GPS coordinates.
 */
export function HiddenDemoBar() {
  const { t } = useTranslation();
  const {
    theme,
    demoMode,
    demoStepIndex,
    demoAutoPlay,
    demoNextEvent,
    demoPrevEvent,
    demoToggleAutoPlay,
    demoReset,
    setDemoMode,
  } = useMission();

  if (demoMode !== 'simulation') {
    return null;
  }

  const currentStep = DEMO_STEPS[demoStepIndex];

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.accent },
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.demoPill, { backgroundColor: theme.accentSoft }]}>
          <Ionicons name="flask" size={12} color={theme.accent} />
          <Text style={[styles.demoPillText, { color: theme.accent }]}>
            DEMO • {demoStepIndex}/{DEMO_STEPS.length - 1}
          </Text>
        </View>

        <Text style={[styles.stepTitle, { color: theme.text }]} numberOfLines={1}>
          {t(`liveDemo.steps.${currentStep.eventKey}.short`)}
        </Text>

        <Pressable
          onPress={() => void setDemoMode('real_gps')}
          accessibilityLabel={t('common.close')}
          style={[styles.closeBtn, { backgroundColor: theme.surfaceMuted }]}
        >
          <Ionicons name="close" size={15} color={theme.textSecondary} />
        </Pressable>
      </View>

      <Text style={[styles.stepDesc, { color: theme.textSecondary }]} numberOfLines={2}>
        {t(`liveDemo.steps.${currentStep.eventKey}.desc`)}
      </Text>

      <View style={styles.controlsRow}>
        <Pressable
          onPress={() => void demoPrevEvent()}
          disabled={demoStepIndex <= 0}
          style={[
            styles.btn,
            {
              backgroundColor: theme.surfaceMuted,
              opacity: demoStepIndex <= 0 ? 0.45 : 1,
            },
          ]}
        >
          <Ionicons name="play-skip-back" size={14} color={theme.text} />
          <Text style={[styles.btnText, { color: theme.text }]}>
            {t('liveDemo.prevEvent')}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => void demoNextEvent()}
          disabled={demoStepIndex >= DEMO_STEPS.length - 1}
          style={[
            styles.btnPrimary,
            {
              backgroundColor: theme.primary,
              opacity: demoStepIndex >= DEMO_STEPS.length - 1 ? 0.45 : 1,
            },
          ]}
        >
          <Text style={[styles.btnText, { color: theme.primaryText }]}>
            {t('liveDemo.nextEvent')}
          </Text>
          <Ionicons name="play-skip-forward" size={14} color={theme.primaryText} />
        </Pressable>

        <Pressable
          onPress={demoToggleAutoPlay}
          style={[
            styles.btn,
            {
              backgroundColor: demoAutoPlay ? theme.accentSoft : theme.surfaceMuted,
              borderColor: demoAutoPlay ? theme.accent : 'transparent',
              borderWidth: 1,
            },
          ]}
        >
          <Ionicons
            name={demoAutoPlay ? 'pause' : 'flash'}
            size={14}
            color={demoAutoPlay ? theme.accent : theme.textSecondary}
          />
          <Text style={[styles.btnText, { color: theme.text }]}>
            {t('liveDemo.autoPlay')}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => void demoReset()}
          accessibilityLabel={t('liveDemo.reset')}
          style={[styles.iconBtn, { backgroundColor: theme.surfaceMuted }]}
        >
          <Ionicons name="refresh" size={15} color={theme.danger} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderRadius: 16,
    padding: 12,
    borderWidth: 1.5,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  demoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  demoPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  stepTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDesc: {
    fontSize: 11,
    lineHeight: 16,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  btnPrimary: {
    flex: 1.15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  btnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
