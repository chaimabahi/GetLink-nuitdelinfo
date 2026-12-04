import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { EUROTUNNEL_GEOFENCES, TERMINAL_COORDINATES } from '@/constants/crossing';
import { useMission } from '@/context/MissionContext';

/**
 * Separated Jury / Developer Testing Panel.
 * Allows testing configurable event signals and simulated GPS coordinates
 * independently from normal GPS-driven user functionality.
 */
export function JuryTestPanel() {
  const { t } = useTranslation();
  const {
    theme,
    travelDirection,
    triggerManualTestEvent,
    simulateGpsFixForTesting,
    simulateGpsSignalDropForTesting,
  } = useMission();

  const [expanded, setExpanded] = useState(false);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      <Pressable
        onPress={() => setExpanded((v) => !v)}
        style={styles.headerBtn}
      >
        <View style={styles.titleGroup}>
          <Ionicons name="flask" size={18} color={theme.accent} />
          <View style={styles.titleTextCol}>
            <Text style={[styles.title, { color: theme.text }]}>
              {t('jury.title')}
            </Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              {t('jury.subtitle')}
            </Text>
          </View>
        </View>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={theme.textSecondary}
        />
      </Pressable>

      {expanded ? (
        <View style={styles.body}>
          <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
            {t('jury.eventsSection')}
          </Text>
          <View style={styles.grid}>
            <Pressable
              onPress={() => void triggerManualTestEvent('turbulence')}
              style={[
                styles.btn,
                { backgroundColor: theme.primarySoft, borderColor: theme.primary },
              ]}
            >
              <Ionicons name="water" size={16} color={theme.primary} />
              <Text style={[styles.btnText, { color: theme.text }]} numberOfLines={1}>
                {t('mission.triggerTurbulence')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void triggerManualTestEvent('tunnel_entry')}
              style={[
                styles.btn,
                { backgroundColor: theme.surfaceMuted, borderColor: theme.primary },
              ]}
            >
              <Ionicons name="moon" size={16} color={theme.primary} />
              <Text style={[styles.btnText, { color: theme.text }]} numberOfLines={1}>
                {t('mission.triggerTunnelEntry')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void triggerManualTestEvent('uk_border')}
              style={[
                styles.btn,
                { backgroundColor: theme.surfaceMuted, borderColor: theme.border },
              ]}
            >
              <Text style={styles.flag}>🇬🇧</Text>
              <Text style={[styles.btnText, { color: theme.text }]} numberOfLines={1}>
                {t('mission.triggerUkBorder')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void triggerManualTestEvent('return_france')}
              style={[
                styles.btn,
                { backgroundColor: theme.successSoft, borderColor: theme.success },
              ]}
            >
              <Text style={styles.flag}>🇫🇷</Text>
              <Text style={[styles.btnText, { color: theme.text }]} numberOfLines={1}>
                {t('mission.triggerReturnFr')}
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
            {t('jury.gpsSection')}
          </Text>
          <View style={styles.grid}>
            <Pressable
              onPress={() =>
                void simulateGpsFixForTesting({
                  ...(travelDirection === 'fr_to_uk'
                    ? EUROTUNNEL_GEOFENCES.ukBorderControlAtCalais.center
                    : TERMINAL_COORDINATES.ukFolkestone),
                  accuracy: 8,
                  speedMps: 18,
                  timestamp: Date.now(),
                })
              }
              style={[
                styles.btn,
                { backgroundColor: theme.surfaceMuted, borderColor: theme.border },
              ]}
            >
              <Ionicons name="shield-checkmark" size={15} color={theme.primary} />
              <Text style={[styles.btnText, { color: theme.text }]} numberOfLines={1}>
                {t('jury.gpsBorder')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                void simulateGpsFixForTesting({
                  ...(travelDirection === 'fr_to_uk'
                    ? EUROTUNNEL_GEOFENCES.frenchTunnelPortal.center
                    : EUROTUNNEL_GEOFENCES.ukTunnelPortal.center),
                  accuracy: 10,
                  speedMps: 35,
                  timestamp: Date.now(),
                })
              }
              style={[
                styles.btn,
                { backgroundColor: theme.surfaceMuted, borderColor: theme.border },
              ]}
            >
              <Ionicons name="subway" size={15} color={theme.primary} />
              <Text style={[styles.btnText, { color: theme.text }]} numberOfLines={1}>
                {t('jury.gpsTunnelPortal')}
              </Text>
            </Pressable>

            <Pressable
              onPress={simulateGpsSignalDropForTesting}
              style={[
                styles.btn,
                { backgroundColor: theme.warningSoft, borderColor: theme.warning },
              ]}
            >
              <Ionicons name="cloud-offline" size={15} color={theme.warning} />
              <Text style={[styles.btnText, { color: theme.text }]} numberOfLines={1}>
                {t('jury.gpsDropTunnel')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                void simulateGpsFixForTesting({
                  ...(travelDirection === 'fr_to_uk'
                    ? TERMINAL_COORDINATES.ukFolkestone
                    : TERMINAL_COORDINATES.franceCoquelles),
                  accuracy: 8,
                  speedMps: 14,
                  timestamp: Date.now(),
                })
              }
              style={[
                styles.btn,
                { backgroundColor: theme.successSoft, borderColor: theme.success },
              ]}
            >
              <Ionicons name="flag" size={15} color={theme.success} />
              <Text style={[styles.btnText, { color: theme.text }]} numberOfLines={1}>
                {t('jury.gpsArrival')}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  headerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  titleTextCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 11,
  },
  body: {
    gap: 10,
    paddingTop: 4,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  btn: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 11,
    borderWidth: 1,
  },
  btnText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
  },
  flag: {
    fontSize: 14,
  },
});
