import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, Marker, Polyline, PROVIDER_DEFAULT } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import {
  EUROTUNNEL_GEOFENCES,
  TERMINAL_COORDINATES,
} from '@/constants/crossing';
import { useMission } from '@/context/MissionContext';
import type { GeoPoint, LocationZoneStatus } from '@/types/mission';

const DEFAULT_CHANNEL_REGION = {
  latitude: 51.014,
  longitude: 1.47,
  latitudeDelta: 0.34,
  longitudeDelta: 0.96,
};

interface SchematicBounds {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

const DEFAULT_SCHEMATIC_BOUNDS: SchematicBounds = {
  minLon: 0.95,
  maxLon: 1.98,
  minLat: 50.85,
  maxLat: 51.18,
};

function computeDynamicBounds(points: (GeoPoint | null | undefined)[]): SchematicBounds {
  let minLon = DEFAULT_SCHEMATIC_BOUNDS.minLon;
  let maxLon = DEFAULT_SCHEMATIC_BOUNDS.maxLon;
  let minLat = DEFAULT_SCHEMATIC_BOUNDS.minLat;
  let maxLat = DEFAULT_SCHEMATIC_BOUNDS.maxLat;

  for (const pt of points) {
    if (!pt) continue;
    if (pt.longitude < minLon + 0.06) minLon = pt.longitude - 0.12;
    if (pt.longitude > maxLon - 0.06) maxLon = pt.longitude + 0.12;
    if (pt.latitude < minLat + 0.03) minLat = pt.latitude - 0.06;
    if (pt.latitude > maxLat - 0.03) maxLat = pt.latitude + 0.06;
  }

  return { minLon, maxLon, minLat, maxLat };
}

function projectGeoToBox(
  point: GeoPoint,
  width: number,
  height: number,
  bounds: SchematicBounds
): { x: number; y: number } {
  const lonSpan = Math.max(0.01, bounds.maxLon - bounds.minLon);
  const latSpan = Math.max(0.01, bounds.maxLat - bounds.minLat);
  const normX = (point.longitude - bounds.minLon) / lonSpan;
  const normY = 1 - (point.latitude - bounds.minLat) / latSpan;

  return {
    x: Math.max(16, Math.min(width - 16, normX * width)),
    y: Math.max(16, Math.min(height - 16, normY * height)),
  };
}

function unprojectBoxToGeo(
  x: number,
  y: number,
  width: number,
  height: number,
  bounds: SchematicBounds
): GeoPoint {
  const clampedX = Math.max(0, Math.min(width, x));
  const clampedY = Math.max(0, Math.min(height, y));
  const longitude =
    bounds.minLon +
    (clampedX / Math.max(1, width)) * (bounds.maxLon - bounds.minLon);
  const latitude =
    bounds.minLat +
    (1 - clampedY / Math.max(1, height)) * (bounds.maxLat - bounds.minLat);
  return {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
  };
}

function computeLineGeometry(
  from: { x: number; y: number },
  to: { x: number; y: number }
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;
  return {
    left: midX - length / 2,
    top: midY,
    width: length,
    angleRad: Math.atan2(dy, dx),
  };
}

function formatCountrySide(
  point: GeoPoint,
  zone: LocationZoneStatus,
  frLabel: string,
  ukLabel: string,
  tunnelLabel: string
): string {
  if (zone === 'INSIDE_TUNNEL') return tunnelLabel;
  return point.longitude >= 1.47 ? frLabel : ukLabel;
}

function formatDestinationDisplay(
  point: GeoPoint | null,
  frLabel: string,
  ukLabel: string,
  fallback: string
): string {
  if (!point) return fallback;
  if (point.label) return point.label;
  const side = point.longitude >= 1.47 ? frLabel : ukLabel;
  return `${side} (${point.latitude.toFixed(2)}°, ${point.longitude.toFixed(2)}°)`;
}

export function CrossingMapCard() {
  const { t } = useTranslation();
  const {
    theme,
    network,
    journeyStatus,
    departure,
    destination,
    fullRoute,
    tunnelSegment,
    gpsState,
    locationZone,
    currentPosition,
    lastKnownGpsFix,
    progressRatio,
    setDeparturePoint,
    setDestinationPoint,
    swapDepartureDestination,
    selectCurrentGpsAsDeparture,
  } = useMission();

  const [pickingTarget, setPickingTarget] = useState<'departure' | 'destination'>('departure');
  const [useOfflineSchematic, setUseOfflineSchematic] = useState(Platform.OS === 'web');
  const [mapSize, setMapSize] = useState({ width: 320, height: 225 });
  const [carPulse] = useState(() => new Animated.Value(1));
  const [carXAnim] = useState(() => new Animated.Value(0));
  const [carYAnim] = useState(() => new Animated.Value(0));
  const mapRef = useRef<MapView | null>(null);

  const showOfflineMap =
    Platform.OS === 'web' ||
    network.connectionTier === 'offline' ||
    useOfflineSchematic;

  const progressPct = Math.round(progressRatio * 100);

  const schematicBounds = useMemo(
    () => computeDynamicBounds([currentPosition, departure, destination]),
    [currentPosition, departure, destination]
  );

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(carPulse, {
          toValue: 1.14,
          duration: 650,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(carPulse, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [carPulse]);

  const projectedCar = useMemo(
    () => projectGeoToBox(currentPosition, mapSize.width, mapSize.height, schematicBounds),
    [currentPosition, mapSize, schematicBounds]
  );

  useEffect(() => {
    Animated.parallel([
      Animated.timing(carXAnim, {
        toValue: projectedCar.x,
        duration: 420,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(carYAnim, {
        toValue: projectedCar.y,
        duration: 420,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, [projectedCar.x, projectedCar.y, carXAnim, carYAnim]);

  const fitFranceUkAndPosition = () => {
    const coords: GeoPoint[] = [
      currentPosition,
      TERMINAL_COORDINATES.franceCoquelles,
      TERMINAL_COORDINATES.ukFolkestone,
    ];
    if (departure) coords.push(departure);
    if (destination) coords.push(destination);

    mapRef.current?.fitToCoordinates(coords, {
      edgePadding: { top: 44, right: 44, bottom: 44, left: 44 },
      animated: true,
    });
  };

  const centerOnCurrentPosition = () => {
    mapRef.current?.animateToRegion(
      {
        latitude: currentPosition.latitude,
        longitude: currentPosition.longitude,
        latitudeDelta: 0.16,
        longitudeDelta: 0.24,
      },
      450
    );
  };

  // Automatically frame current position and France/UK destination on the native map when route points change
  useEffect(() => {
    if (showOfflineMap || !destination) return;
    const coords: GeoPoint[] = [currentPosition, destination];
    if (departure) coords.push(departure);
    mapRef.current?.fitToCoordinates(coords, {
      edgePadding: { top: 44, right: 44, bottom: 44, left: 44 },
      animated: true,
    });
  }, [showOfflineMap, departure, destination, currentPosition]);

  const handleMapCoordinatePick = (coord: GeoPoint) => {
    if (journeyStatus === 'active') return;
    if (pickingTarget === 'departure') {
      void setDeparturePoint(coord);
      setPickingTarget('destination');
    } else {
      void setDestinationPoint(coord);
    }
  };

  const handleUseMyGps = async () => {
    const ok = await selectCurrentGpsAsDeparture();
    if (ok) {
      setPickingTarget('destination');
      centerOnCurrentPosition();
    }
  };

  const handleSelectDeparturePoint = (point: GeoPoint) => {
    if (journeyStatus === 'active') return;
    void setDeparturePoint(point);
    setPickingTarget('destination');
  };

  const handleSelectDestinationPoint = (point: GeoPoint) => {
    if (journeyStatus === 'active') return;
    void setDestinationPoint(point);
    setPickingTarget('destination');
  };

  const isDepartureGps = Boolean(departure && departure.label === 'GPS');
  const isDepartureFrance = Boolean(
    departure && departure.label !== 'GPS' && departure.longitude >= 1.47
  );
  const isDepartureUk = Boolean(
    departure && departure.label !== 'GPS' && departure.longitude < 1.47
  );
  const isDestinationFrance = Boolean(destination && destination.longitude >= 1.47);
  const isDestinationUk = Boolean(destination && destination.longitude < 1.47);

  const gpsBadgeConfig = useMemo(() => {
    if (gpsState === 'SIMULATION') {
      return {
        label: t('map.simulationModeBadge'),
        color: theme.accent,
        bg: theme.accentSoft,
        icon: 'game-controller' as const,
      };
    }
    if (gpsState === 'GPS_ACTIVE') {
      return {
        label: t('map.gpsActive'),
        color: theme.success,
        bg: theme.successSoft,
        icon: 'locate' as const,
      };
    }
    if (gpsState === 'ESTIMATED_POSITION') {
      return {
        label: t('map.estimatedPosition'),
        color: theme.warning,
        bg: theme.warningSoft,
        icon: 'compass-outline' as const,
      };
    }
    return {
      label: t('map.gpsSignalLost'),
      color: theme.danger,
      bg: theme.dangerSoft,
      icon: 'alert-circle' as const,
    };
  }, [gpsState, t, theme]);

  const zoneColor =
    locationZone === 'INSIDE_TUNNEL'
      ? theme.primary
      : locationZone === 'APPROACHING_TUNNEL'
        ? theme.warning
        : theme.success;

  const departureBox = departure
    ? projectGeoToBox(departure, mapSize.width, mapSize.height, schematicBounds)
    : null;
  const destinationBox = destination
    ? projectGeoToBox(destination, mapSize.width, mapSize.height, schematicBounds)
    : null;
  const frPortalBox = projectGeoToBox(
    EUROTUNNEL_GEOFENCES.frenchTunnelPortal.center,
    mapSize.width,
    mapSize.height,
    schematicBounds
  );
  const ukPortalBox = projectGeoToBox(
    EUROTUNNEL_GEOFENCES.ukTunnelPortal.center,
    mapSize.width,
    mapSize.height,
    schematicBounds
  );
  const frTerminalBox = projectGeoToBox(
    TERMINAL_COORDINATES.franceCoquelles,
    mapSize.width,
    mapSize.height,
    schematicBounds
  );
  const ukTerminalBox = projectGeoToBox(
    TERMINAL_COORDINATES.ukFolkestone,
    mapSize.width,
    mapSize.height,
    schematicBounds
  );

  const tunnelGeom = computeLineGeometry(ukPortalBox, frPortalBox);
  const routeGeom =
    departureBox && destinationBox
      ? computeLineGeometry(departureBox, destinationBox)
      : destinationBox
        ? computeLineGeometry(projectedCar, destinationBox)
        : null;

  const currentSideLabel = formatCountrySide(
    currentPosition,
    locationZone,
    t('map.franceShort'),
    t('map.ukShort'),
    t('map.sideTunnel')
  );
  const destinationDisplay = formatDestinationDisplay(
    destination,
    t('map.franceShort'),
    t('map.ukShort'),
    t('map.chooseFranceOrUk')
  );

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <Ionicons name="map" size={18} color={theme.primary} />
          <Text style={[styles.title, { color: theme.text }]}>{t('map.title')}</Text>
        </View>

        <View style={styles.rightPills}>
          <View style={[styles.pctBadge, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.pctText, { color: theme.primary }]}>{progressPct}%</Text>
          </View>
          {Platform.OS !== 'web' ? (
            <Pressable
              onPress={() => setUseOfflineSchematic((v) => !v)}
              style={[styles.modeBtn, { backgroundColor: theme.surfaceMuted }]}
            >
              <Text style={[styles.modeBtnText, { color: theme.textSecondary }]}>
                {showOfflineMap ? t('map.vectorMode') : t('map.liveMapMode')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Location Zone + GPS State Badges */}
      <View style={styles.badgesRow}>
        <View
          style={[
            styles.statusChip,
            { backgroundColor: theme.surfaceMuted, borderColor: zoneColor },
          ]}
        >
          <View style={[styles.dot, { backgroundColor: zoneColor }]} />
          <Text style={[styles.chipText, { color: theme.text }]}>
            {t(`map.zones.${locationZone}`)}
          </Text>
        </View>

        <View
          style={[
            styles.statusChip,
            { backgroundColor: gpsBadgeConfig.bg, borderColor: gpsBadgeConfig.color },
          ]}
        >
          <Ionicons name={gpsBadgeConfig.icon} size={13} color={gpsBadgeConfig.color} />
          <Text style={[styles.chipText, { color: gpsBadgeConfig.color }]}>
            {gpsBadgeConfig.label}
          </Text>
        </View>
      </View>

      {/* User Route Picker Toolbar (only editable in Real GPS Mode when not active) */}
      {gpsState !== 'SIMULATION' && journeyStatus !== 'active' ? (
        <View style={styles.pickerSection}>
          {/* Departure / Current Position selector: GPS, France, or UK */}
          <View style={[styles.selectorBlock, { backgroundColor: theme.surfaceMuted, borderColor: theme.border }]}>
            <View style={styles.selectorHeaderRow}>
              <Pressable
                onPress={() => setPickingTarget('departure')}
                style={[
                  styles.pickerTabCompact,
                  {
                    backgroundColor:
                      pickingTarget === 'departure' ? theme.primary : theme.surface,
                    borderColor:
                      pickingTarget === 'departure' ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pickerTabText,
                    {
                      color:
                        pickingTarget === 'departure' ? theme.primaryText : theme.text,
                    },
                  ]}
                >
                  {t('map.currentOrDeparture')} {departure ? '✓' : ''}
                </Text>
              </Pressable>

              {departure && destination ? (
                <Pressable
                  onPress={() => void swapDepartureDestination()}
                  accessibilityLabel={t('map.swapRoute')}
                  style={[styles.swapBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                >
                  <Ionicons name="swap-vertical" size={15} color={theme.primary} />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.quickPresetsRow}>
              <Pressable
                onPress={() => void handleUseMyGps()}
                style={[
                  styles.presetBtn,
                  {
                    backgroundColor: isDepartureGps ? theme.primarySoft : theme.surface,
                    borderColor: isDepartureGps ? theme.primary : theme.border,
                  },
                ]}
              >
                <Ionicons name="locate" size={13} color={theme.primary} />
                <Text
                  style={[
                    styles.presetText,
                    { color: isDepartureGps ? theme.primary : theme.text },
                  ]}
                  numberOfLines={1}
                >
                  {t('map.useMyGps')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleSelectDeparturePoint(TERMINAL_COORDINATES.franceCoquelles)}
                style={[
                  styles.presetBtn,
                  {
                    backgroundColor: isDepartureFrance ? theme.primarySoft : theme.surface,
                    borderColor: isDepartureFrance ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.presetText,
                    { color: isDepartureFrance ? theme.primary : theme.text },
                  ]}
                  numberOfLines={1}
                >
                  {t('map.franceShort')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleSelectDeparturePoint(TERMINAL_COORDINATES.ukFolkestone)}
                style={[
                  styles.presetBtn,
                  {
                    backgroundColor: isDepartureUk ? theme.primarySoft : theme.surface,
                    borderColor: isDepartureUk ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.presetText,
                    { color: isDepartureUk ? theme.primary : theme.text },
                  ]}
                  numberOfLines={1}
                >
                  {t('map.ukShort')}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Destination selector: France or UK */}
          <View style={[styles.selectorBlock, { backgroundColor: theme.surfaceMuted, borderColor: theme.border }]}>
            <View style={styles.selectorHeaderRow}>
              <Pressable
                onPress={() => setPickingTarget('destination')}
                style={[
                  styles.pickerTabCompact,
                  {
                    backgroundColor:
                      pickingTarget === 'destination' ? theme.primary : theme.surface,
                    borderColor:
                      pickingTarget === 'destination' ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pickerTabText,
                    {
                      color:
                        pickingTarget === 'destination' ? theme.primaryText : theme.text,
                    },
                  ]}
                >
                  {t('map.pickDestination')} {destination ? '✓' : ''}
                </Text>
              </Pressable>
            </View>

            <View style={styles.quickPresetsRow}>
              <Pressable
                onPress={() => handleSelectDestinationPoint(TERMINAL_COORDINATES.franceCoquelles)}
                style={[
                  styles.presetBtn,
                  {
                    backgroundColor: isDestinationFrance ? theme.primarySoft : theme.surface,
                    borderColor: isDestinationFrance ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.presetText,
                    { color: isDestinationFrance ? theme.primary : theme.text },
                  ]}
                  numberOfLines={1}
                >
                  {t('map.francePreset')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleSelectDestinationPoint(TERMINAL_COORDINATES.ukFolkestone)}
                style={[
                  styles.presetBtn,
                  {
                    backgroundColor: isDestinationUk ? theme.primarySoft : theme.surface,
                    borderColor: isDestinationUk ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.presetText,
                    { color: isDestinationUk ? theme.primary : theme.text },
                  ]}
                  numberOfLines={1}
                >
                  {t('map.ukPreset')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {/* Interactive Map Canvas */}
      <View
        style={[styles.mapBox, { borderColor: theme.border }]}
        onLayout={(e) =>
          setMapSize({
            width: e.nativeEvent.layout.width,
            height: e.nativeEvent.layout.height,
          })
        }
      >
        {!showOfflineMap ? (
          <View style={styles.nativeMapWrap}>
            <MapView
              ref={mapRef}
              style={styles.nativeMap}
              provider={PROVIDER_DEFAULT}
              initialRegion={DEFAULT_CHANNEL_REGION}
              userInterfaceStyle={theme.isDark ? 'dark' : 'light'}
              showsUserLocation={gpsState === 'GPS_ACTIVE'}
              onPress={(e) => handleMapCoordinatePick(e.nativeEvent.coordinate)}
            >
              {fullRoute.length >= 2 ? (
                <Polyline
                  coordinates={fullRoute}
                  strokeColor={theme.primary}
                  strokeWidth={4}
                />
              ) : destination ? (
                <Polyline
                  coordinates={[currentPosition, destination]}
                  strokeColor={theme.primary}
                  strokeWidth={3}
                  lineDashPattern={[6, 4]}
                />
              ) : null}

              {tunnelSegment.length >= 2 ? (
                <Polyline
                  coordinates={tunnelSegment}
                  strokeColor={theme.accent}
                  strokeWidth={6}
                  lineDashPattern={[5, 4]}
                />
              ) : null}

              {/* Configured Eurotunnel Portal Geofences */}
              <Circle
                center={EUROTUNNEL_GEOFENCES.frenchTunnelPortal.center}
                radius={EUROTUNNEL_GEOFENCES.frenchTunnelPortal.radiusKm * 1000}
                strokeColor="rgba(34, 193, 220, 0.7)"
                fillColor="rgba(34, 193, 220, 0.14)"
              />
              <Circle
                center={EUROTUNNEL_GEOFENCES.ukTunnelPortal.center}
                radius={EUROTUNNEL_GEOFENCES.ukTunnelPortal.radiusKm * 1000}
                strokeColor="rgba(245, 158, 11, 0.7)"
                fillColor="rgba(245, 158, 11, 0.14)"
              />

              {departure ? (
                <Marker
                  coordinate={departure}
                  pinColor="green"
                  title={departure.label ?? t('map.departurePin')}
                  draggable={journeyStatus !== 'active'}
                  onDragEnd={(e) => void setDeparturePoint(e.nativeEvent.coordinate)}
                />
              ) : null}

              {destination ? (
                <Marker
                  coordinate={destination}
                  pinColor="red"
                  title={destination.label ?? t('map.destinationPin')}
                  description={destinationDisplay}
                  draggable={journeyStatus !== 'active'}
                  onDragEnd={(e) => void setDestinationPoint(e.nativeEvent.coordinate)}
                />
              ) : null}

              {gpsState !== 'GPS_ACTIVE' && gpsState !== 'SIMULATION' && lastKnownGpsFix ? (
                <Marker
                  coordinate={{
                    latitude: lastKnownGpsFix.latitude,
                    longitude: lastKnownGpsFix.longitude,
                  }}
                  pinColor="orange"
                  title={t('map.lastKnownGps')}
                />
              ) : null}

              <Marker
                coordinate={currentPosition}
                anchor={{ x: 0.5, y: 0.5 }}
                title={`${t('map.currentPositionLabel')} • ${currentSideLabel}`}
                description={gpsBadgeConfig.label}
              >
                <Animated.View
                  style={[
                    styles.carPin,
                    {
                      backgroundColor: gpsBadgeConfig.color,
                      transform: [{ scale: carPulse }],
                    },
                  ]}
                >
                  <Ionicons name="car-sport" size={16} color="#FFFFFF" />
                </Animated.View>
              </Marker>
            </MapView>

            {/* Map Camera Quick Controls: Center on Current Position / Fit France <-> UK */}
            <View style={styles.mapOverlayControls}>
              <Pressable
                onPress={centerOnCurrentPosition}
                style={[
                  styles.mapFloatBtn,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Ionicons name="locate" size={13} color={theme.primary} />
                <Text style={[styles.mapFloatBtnText, { color: theme.text }]}>
                  {t('map.centerOnMe')}
                </Text>
              </Pressable>
              <Pressable
                onPress={fitFranceUkAndPosition}
                style={[
                  styles.mapFloatBtn,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Ionicons name="scan" size={13} color={theme.primary} />
                <Text style={[styles.mapFloatBtnText, { color: theme.text }]}>
                  {t('map.fitRoute')}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            onPress={(e) => {
              const { locationX, locationY } = e.nativeEvent;
              const coord = unprojectBoxToGeo(
                locationX,
                locationY,
                mapSize.width,
                mapSize.height,
                schematicBounds
              );
              handleMapCoordinatePick(coord);
            }}
            style={[
              styles.offlineMapCanvas,
              { backgroundColor: theme.isDark ? '#061B2E' : '#CBEAF7' },
            ]}
          >
            {/* Reference coasts: United Kingdom & France */}
            <View
              pointerEvents="none"
              style={[
                styles.ukCoast,
                { backgroundColor: theme.isDark ? '#18362B' : '#BDE3B9' },
              ]}
            >
              <Text style={[styles.coastLabelUk, { color: theme.isDark ? '#A7F3D0' : '#14532D' }]}>
                {t('map.ukShort')}
              </Text>
            </View>
            <View
              pointerEvents="none"
              style={[
                styles.frCoast,
                { backgroundColor: theme.isDark ? '#18362B' : '#BDE3B9' },
              ]}
            >
              <Text style={[styles.coastLabelFr, { color: theme.isDark ? '#A7F3D0' : '#14532D' }]}>
                {t('map.franceShort')}
              </Text>
            </View>

            {/* Terminal Reference Dots (Folkestone UK & Coquelles FR) */}
            <View
              pointerEvents="none"
              style={[
                styles.terminalDot,
                { left: ukTerminalBox.x - 4, top: ukTerminalBox.y - 4, borderColor: theme.textSecondary },
              ]}
            />
            <View
              pointerEvents="none"
              style={[
                styles.terminalDot,
                { left: frTerminalBox.x - 4, top: frTerminalBox.y - 4, borderColor: theme.textSecondary },
              ]}
            />

            {/* Highlighted Tunnel Section between Portals */}
            <View
              pointerEvents="none"
              style={[
                styles.tunnelLine,
                {
                  borderColor: theme.accent,
                  left: tunnelGeom.left,
                  top: tunnelGeom.top,
                  width: tunnelGeom.width,
                  transform: [{ rotate: `${tunnelGeom.angleRad}rad` }],
                },
              ]}
            />

            {/* Route Line connecting Departure (or Current Position) -> Destination */}
            {routeGeom ? (
              <View
                pointerEvents="none"
                style={[
                  styles.routeLine,
                  {
                    borderColor: theme.primary,
                    left: routeGeom.left,
                    top: routeGeom.top,
                    width: routeGeom.width,
                    transform: [{ rotate: `${routeGeom.angleRad}rad` }],
                  },
                ]}
              />
            ) : null}

            {/* Departure Marker A */}
            {departureBox ? (
              <View
                pointerEvents="none"
                style={[
                  styles.endpointPin,
                  { left: departureBox.x - 11, top: departureBox.y - 11, backgroundColor: theme.success },
                ]}
              >
                <Text style={styles.endpointText}>A</Text>
              </View>
            ) : null}

            {/* Destination Marker B */}
            {destinationBox ? (
              <View
                pointerEvents="none"
                style={[
                  styles.endpointPin,
                  { left: destinationBox.x - 11, top: destinationBox.y - 11, backgroundColor: theme.danger },
                ]}
              >
                <Text style={styles.endpointText}>B</Text>
              </View>
            ) : null}

            {/* Animated Car Marker */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.offlineCarWrap,
                {
                  transform: [
                    { translateX: carXAnim },
                    { translateY: carYAnim },
                    { scale: carPulse },
                  ],
                },
              ]}
            >
              <View style={[styles.carPin, { backgroundColor: gpsBadgeConfig.color }]}>
                <Ionicons name="car-sport" size={15} color="#FFFFFF" />
              </View>
            </Animated.View>

            <View pointerEvents="none" style={styles.offlineWatermark}>
              <Ionicons name="layers" size={12} color={theme.textSecondary} />
              <Text style={[styles.watermarkText, { color: theme.textSecondary }]}>
                {t('map.tapToSetPoint')}
              </Text>
            </View>
          </Pressable>
        )}
      </View>

      {/* Live Current Position & France / UK Destination Summary */}
      <View style={styles.summaryGrid}>
        <View style={[styles.summaryBox, { backgroundColor: theme.surfaceMuted }]}>
          <View style={styles.summaryHead}>
            <View style={[styles.summaryDot, { backgroundColor: gpsBadgeConfig.color }]} />
            <Text style={[styles.summaryMeta, { color: theme.textMuted }]} numberOfLines={1}>
              {t('map.currentPositionLabel')} • {currentSideLabel}
            </Text>
          </View>
          <Text style={[styles.summaryValue, { color: theme.text }]} numberOfLines={1}>
            {currentPosition.latitude.toFixed(4)}, {currentPosition.longitude.toFixed(4)}
          </Text>
        </View>

        <View style={[styles.summaryBox, { backgroundColor: theme.surfaceMuted }]}>
          <View style={styles.summaryHead}>
            <View style={[styles.summaryDot, { backgroundColor: theme.danger }]} />
            <Text style={[styles.summaryMeta, { color: theme.textMuted }]} numberOfLines={1}>
              {t('map.destinationLabel')}
            </Text>
          </View>
          <Text style={[styles.summaryValue, { color: theme.text }]} numberOfLines={1}>
            {destinationDisplay}
          </Text>
        </View>
      </View>

      {gpsState === 'SIMULATION' || (gpsState !== 'GPS_ACTIVE' && lastKnownGpsFix) ? (
        <View style={styles.footerRow}>
          <Text style={[styles.coordText, { color: theme.textMuted }]}>
            {gpsState === 'SIMULATION'
              ? t('map.simulationDisclaimer')
              : `${t('map.lastKnownGps')}: ${lastKnownGpsFix?.latitude.toFixed(3)}, ${lastKnownGpsFix?.longitude.toFixed(3)}`}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  rightPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pctBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pctText: {
    fontSize: 12,
    fontWeight: '800',
  },
  modeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  modeBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  pickerSection: {
    gap: 8,
  },
  selectorBlock: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 7,
    gap: 6,
  },
  selectorHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pickerTabCompact: {
    flex: 1,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  pickerTabText: {
    fontSize: 11,
    fontWeight: '700',
  },
  swapBtn: {
    width: 32,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickPresetsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  presetBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 11,
    fontWeight: '700',
  },
  mapBox: {
    height: 225,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  nativeMapWrap: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  nativeMap: {
    width: '100%',
    height: '100%',
  },
  mapOverlayControls: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    gap: 6,
  },
  mapFloatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 3,
  },
  mapFloatBtnText: {
    fontSize: 10,
    fontWeight: '800',
  },
  offlineMapCanvas: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  ukCoast: {
    position: 'absolute',
    top: -30,
    left: -30,
    width: 175,
    height: 115,
    borderBottomRightRadius: 80,
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
    paddingLeft: 40,
    paddingBottom: 14,
  },
  frCoast: {
    position: 'absolute',
    bottom: -35,
    right: -30,
    width: 185,
    height: 120,
    borderTopLeftRadius: 85,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingRight: 40,
    paddingTop: 14,
  },
  coastLabelUk: {
    fontSize: 10,
    fontWeight: '800',
  },
  coastLabelFr: {
    fontSize: 10,
    fontWeight: '800',
  },
  terminalDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  tunnelLine: {
    position: 'absolute',
    height: 0,
    borderTopWidth: 5,
    opacity: 0.7,
  },
  routeLine: {
    position: 'absolute',
    height: 0,
    borderTopWidth: 3,
    borderStyle: 'dashed',
  },
  endpointPin: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  endpointText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  offlineCarWrap: {
    position: 'absolute',
    left: -14,
    top: -14,
  },
  carPin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 4,
  },
  offlineWatermark: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.22)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  watermarkText: {
    fontSize: 10,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  coordText: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryBox: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 2,
  },
  summaryHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  summaryDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  summaryMeta: {
    fontSize: 10,
    fontWeight: '700',
    flexShrink: 1,
  },
  summaryValue: {
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
