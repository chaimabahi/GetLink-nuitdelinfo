import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, Easing, useColorScheme } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useNetworkState } from 'expo-network';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import {
  TERMINAL_COORDINATES,
  TURBULENCE_DURATION_MS,
  getStageById,
} from '@/constants/crossing';
import { DEMO_ROUTE_DATA, DEMO_STEPS } from '@/services/demoSimulation';
import {
  getFamilyActivitiesWithProgress,
  getGameScores,
  getPendingSyncItems,
  getTunnelFacts,
  recordGameScore,
  toggleFamilyActivity,
} from '@/db/database';
import {
  JourneyEventManager,
  type JourneySnapshot,
  type JourneyTransitionResult,
} from '@/services/journeyManager';
import { preloadOfflineMissionPack } from '@/services/preload';
import {
  type EffectiveNetworkStatus,
  evaluateNetworkOnline,
  syncPendingDataIfOnline,
} from '@/services/networkSync';
import {
  DEFAULT_PREFERENCES,
  loadMissionPreferences,
  saveAutoLanguagePref,
  saveJourneyPlan,
  saveLanguagePref,
  savePlayerName,
  saveSimulatedDegradedPref,
  saveSimulatedOfflinePref,
  saveThemeModePref,
} from '@/storage/preferences';
import { type AppThemeColors, darkTheme, lightTheme } from '@/theme/colors';
import type {
  AppLanguage,
  CrossingStageId,
  FamilyActivity,
  GameScoreRecord,
  GameType,
  GeoPoint,
  GpsFix,
  GpsTrackingState,
  JourneyStatus,
  LocationZoneStatus,
  OfflinePackStatus,
  SimulationBannerEvent,
  SimulationEventKind,
  ThemeMode,
  TravelDirection,
  TunnelFact,
} from '@/types/mission';

interface MissionContextValue {
  ready: boolean;
  theme: AppThemeColors;
  themeMode: ThemeMode;
  themeAnim: Animated.Value;
  languageAnim: Animated.Value;
  language: AppLanguage;
  autoLanguage: boolean;
  playerName: string;
  journeyStatus: JourneyStatus;
  departure: GeoPoint | null;
  destination: GeoPoint | null;
  fullRoute: GeoPoint[];
  tunnelSegment: GeoPoint[];
  crossesTunnel: boolean;
  travelDirection: TravelDirection;
  currentStageId: CrossingStageId;
  gpsState: GpsTrackingState;
  gpsPermissionStatus: 'unknown' | 'granted' | 'denied';
  locationZone: LocationZoneStatus;
  currentPosition: GeoPoint;
  lastKnownGpsFix: GpsFix | null;
  distanceTravelledKm: number;
  remainingDistanceKm: number | null;
  totalDistanceKm: number;
  progressRatio: number;
  depthMeters: number;
  isTurbulenceActive: boolean;
  demoMode: 'real_gps' | 'simulation';
  demoStepIndex: number;
  demoAutoPlay: boolean;
  demoPlaying: boolean;
  network: EffectiveNetworkStatus;
  offlinePack: OfflinePackStatus;
  pendingSyncCount: number;
  lastSyncAt: string | null;
  scores: GameScoreRecord[];
  activities: FamilyActivity[];
  facts: TunnelFact[];
  toastMessage: string | null;
  activeBannerEvent: SimulationBannerEvent | null;
  setPlayerName: (name: string) => Promise<void>;
  setLanguageManual: (lang: AppLanguage) => Promise<void>;
  setAutoLanguage: (enabled: boolean) => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  setSimulatedOffline: (simulated: boolean) => Promise<void>;
  setSimulatedDegraded: (simulated: boolean) => Promise<void>;
  setDeparturePoint: (point: GeoPoint) => Promise<void>;
  setDestinationPoint: (point: GeoPoint) => Promise<void>;
  swapDepartureDestination: () => Promise<void>;
  selectCurrentGpsAsDeparture: () => Promise<boolean>;
  requestGpsPermission: () => Promise<boolean>;
  confirmAndStartJourney: () => Promise<void>;
  pauseJourney: () => void;
  resumeJourney: () => void;
  resetJourney: (clearPoints?: boolean) => Promise<void>;
  dispatchTrustedEventSignal: (event: SimulationEventKind) => Promise<void>;
  triggerManualTestEvent: (event: SimulationEventKind) => Promise<void>;
  simulateGpsFixForTesting: (fix: GpsFix) => Promise<void>;
  simulateGpsSignalDropForTesting: () => void;
  setDemoMode: (mode: 'real_gps' | 'simulation') => Promise<void>;
  demoNextEvent: () => Promise<void>;
  demoPrevEvent: () => Promise<void>;
  demoTogglePlay: () => void;
  demoToggleAutoPlay: () => void;
  demoReset: () => Promise<void>;
  demoJumpToStep: (stepIndex: number) => Promise<void>;
  runPreloadPack: () => Promise<OfflinePackStatus>;
  saveScore: (params: {
    gameType: GameType;
    score: number;
    maxScore: number;
    durationSec: number;
    metadata?: Record<string, unknown>;
  }) => Promise<void>;
  toggleActivityDone: (activityId: string, completed: boolean) => Promise<void>;
  triggerSyncNow: () => Promise<number>;
  dismissToast: () => void;
  dismissBannerEvent: () => void;
}

const MissionContext = createContext<MissionContextValue | null>(null);

async function safeHapticImpact(style: Haptics.ImpactFeedbackStyle): Promise<void> {
  try {
    await Haptics.impactAsync(style);
  } catch {
    // Safe no-op on simulators/web without haptic hardware
  }
}

async function safeHapticNotification(type: Haptics.NotificationFeedbackType): Promise<void> {
  try {
    await Haptics.notificationAsync(type);
  } catch {
    // Safe no-op on simulators/web without haptic hardware
  }
}

export function MissionProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const systemScheme = useColorScheme();
  const rawNetworkState = useNetworkState();

  const managerRef = useRef<JourneyEventManager>(new JourneyEventManager());
  const [snapshot, setSnapshot] = useState<JourneySnapshot>(() =>
    new JourneyEventManager().getSnapshot()
  );

  const [ready, setReady] = useState(false);
  const [playerName, setPlayerNameState] = useState(DEFAULT_PREFERENCES.playerName);
  const [language, setLanguageState] = useState<AppLanguage>(DEFAULT_PREFERENCES.language);
  const [autoLanguage, setAutoLanguageState] = useState(DEFAULT_PREFERENCES.autoLanguage);
  const [themeMode, setThemeModeState] = useState<ThemeMode>(DEFAULT_PREFERENCES.themeMode);
  const [gpsPermissionStatus, setGpsPermissionStatus] = useState<
    'unknown' | 'granted' | 'denied'
  >('unknown');
  const [isTurbulenceActive, setIsTurbulenceActive] = useState(false);
  const [demoMode, setDemoModeState] = useState<'real_gps' | 'simulation'>('real_gps');
  const [demoStepIndex, setDemoStepIndex] = useState(0);
  const [demoPlaying, setDemoPlaying] = useState(false);
  const [demoAutoPlay, setDemoAutoPlay] = useState(false);
  const [simulatedOffline, setSimulatedOfflineState] = useState(false);
  const [simulatedDegraded, setSimulatedDegradedState] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [offlinePack, setOfflinePack] = useState<OfflinePackStatus>(
    DEFAULT_PREFERENCES.offlinePack
  );

  const [scores, setScores] = useState<GameScoreRecord[]>([]);
  const [activities, setActivities] = useState<FamilyActivity[]>([]);
  const [facts, setFacts] = useState<TunnelFact[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeBannerEvent, setActiveBannerEvent] = useState<SimulationBannerEvent | null>(null);

  const [themeAnim] = useState(() => new Animated.Value(0));
  const [languageAnim] = useState(() => new Animated.Value(1));

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turbulenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hapticIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prevOnlineRef = useRef<boolean | null>(null);
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 4500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(null);
  }, []);

  const showBannerEvent = useCallback(
    (
      kind: SimulationEventKind,
      title: string,
      subtitle: string,
      accentColor: string,
      icon: string,
      durationMs = 4200
    ) => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      setActiveBannerEvent({
        id: `${kind}_${Date.now()}`,
        kind,
        title,
        subtitle,
        accentColor,
        icon,
        durationMs,
      });
      bannerTimerRef.current = setTimeout(() => setActiveBannerEvent(null), durationMs);
    },
    []
  );

  const dismissBannerEvent = useCallback(() => {
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    setActiveBannerEvent(null);
  }, []);

  const animateLanguageSwitch = useCallback(
    async (targetLang: AppLanguage) => {
      Animated.timing(languageAnim, {
        toValue: 0.72,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start(async () => {
        setLanguageState(targetLang);
        await i18n.changeLanguage(targetLang);
        await saveLanguagePref(targetLang);
        Animated.spring(languageAnim, {
          toValue: 1,
          tension: 90,
          friction: 10,
          useNativeDriver: true,
        }).start();
      });
    },
    [languageAnim]
  );

  const refreshLocalData = useCallback(async () => {
    const [loadedScores, loadedActivities, loadedFacts, pending] = await Promise.all([
      getGameScores(30),
      getFamilyActivitiesWithProgress(),
      getTunnelFacts(),
      getPendingSyncItems(),
    ]);
    setScores(loadedScores);
    setActivities(loadedActivities);
    setFacts(loadedFacts);
    setPendingSyncCount(pending.length);
  }, []);

  // Bootstrap AsyncStorage + SQLite Offline Pack + saved user route
  useEffect(() => {
    let mounted = true;
    (async () => {
      const prefs = await loadMissionPreferences();
      const pack = await preloadOfflineMissionPack();
      await i18n.changeLanguage(prefs.language);

      if (!mounted) return;
      if (prefs.journeyPlan.departure && prefs.journeyPlan.destination) {
        const snap = managerRef.current.setUserRoute(
          prefs.journeyPlan.departure,
          prefs.journeyPlan.destination,
          prefs.journeyPlan.confirmed
        );
        setSnapshot(snap);
      }

      setPlayerNameState(prefs.playerName);
      setLanguageState(prefs.language);
      setAutoLanguageState(prefs.autoLanguage);
      setThemeModeState(prefs.themeMode);
      setSimulatedOfflineState(prefs.simulatedOffline);
      setSimulatedDegradedState(prefs.simulatedDegraded);
      setLastSyncAt(prefs.lastSyncAt);
      setOfflinePack(pack);

      await refreshLocalData();
      if (mounted) setReady(true);
    })();

    return () => {
      mounted = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      if (turbulenceTimerRef.current) clearTimeout(turbulenceTimerRef.current);
      if (hapticIntervalRef.current) clearInterval(hapticIntervalRef.current);
      locationSubRef.current?.remove();
    };
  }, [refreshLocalData]);

  const network = useMemo(
    () => evaluateNetworkOnline(rawNetworkState, simulatedOffline, simulatedDegraded),
    [rawNetworkState, simulatedOffline, simulatedDegraded]
  );

  const activeStageIdForTheme =
    demoMode === 'simulation'
      ? DEMO_STEPS[demoStepIndex].stageId
      : snapshot.currentStageId;

  const currentStage = useMemo(
    () => getStageById(activeStageIdForTheme),
    [activeStageIdForTheme]
  );

  const isDarkActive = useMemo(() => {
    if (themeMode === 'dark') return true;
    if (themeMode === 'light') return false;
    return currentStage.autoDarkMode || (systemScheme === 'dark' && currentStage.autoDarkMode);
  }, [themeMode, currentStage, systemScheme]);

  const theme = useMemo(() => (isDarkActive ? darkTheme : lightTheme), [isDarkActive]);

  useEffect(() => {
    Animated.timing(themeAnim, {
      toValue: isDarkActive ? 1 : 0,
      duration: 850,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [isDarkActive, themeAnim]);

  const startTurbulenceWaveEffect = useCallback(
    async (langForText: AppLanguage) => {
      if (turbulenceTimerRef.current) clearTimeout(turbulenceTimerRef.current);
      if (hapticIntervalRef.current) clearInterval(hapticIntervalRef.current);

      setIsTurbulenceActive(true);
      showBannerEvent(
        'turbulence',
        i18n.t('autoEvents.turbulenceTitle', { lng: langForText }),
        i18n.t('autoEvents.turbulenceSub', { lng: langForText }),
        '#0EA5E9',
        'water',
        TURBULENCE_DURATION_MS
      );

      void safeHapticNotification(Haptics.NotificationFeedbackType.Warning);
      void safeHapticImpact(Haptics.ImpactFeedbackStyle.Heavy);

      hapticIntervalRef.current = setInterval(() => {
        void safeHapticImpact(Haptics.ImpactFeedbackStyle.Medium);
      }, 600);

      turbulenceTimerRef.current = setTimeout(() => {
        if (hapticIntervalRef.current) {
          clearInterval(hapticIntervalRef.current);
          hapticIntervalRef.current = null;
        }
        setIsTurbulenceActive(false);
      }, TURBULENCE_DURATION_MS);
    },
    [showBannerEvent]
  );

  const handleTransitionResult = useCallback(
    async (result: JourneyTransitionResult) => {
      setSnapshot(result.snapshot);

      const nextStage = getStageById(result.snapshot.currentStageId);
      const effectiveLang =
        autoLanguage && nextStage.autoLanguage ? nextStage.autoLanguage : language;

      if (
        result.stageChanged &&
        autoLanguage &&
        nextStage.autoLanguage &&
        nextStage.autoLanguage !== language
      ) {
        await animateLanguageSwitch(nextStage.autoLanguage);
      }

      for (const evt of result.newlyTriggeredEvents) {
        if (evt === 'uk_border') {
          void safeHapticNotification(Haptics.NotificationFeedbackType.Success);
          if (autoLanguage) await animateLanguageSwitch('en');
          showBannerEvent(
            'uk_border',
            i18n.t('autoEvents.ukBorderTitle', { lng: 'en' }),
            i18n.t('autoEvents.ukBorderSub', { lng: 'en' }),
            '#2563EB',
            'shield-checkmark',
            4200
          );
        } else if (evt === 'tunnel_entry') {
          void safeHapticImpact(Haptics.ImpactFeedbackStyle.Medium);
          showBannerEvent(
            'tunnel_entry',
            i18n.t('autoEvents.tunnelEntryTitle', { lng: effectiveLang }),
            i18n.t('autoEvents.tunnelEntrySub', { lng: effectiveLang }),
            '#22C1DC',
            'subway',
            4200
          );
        } else if (evt === 'folkestone_exit') {
          void safeHapticImpact(Haptics.ImpactFeedbackStyle.Light);
          showBannerEvent(
            'folkestone_exit',
            i18n.t('autoEvents.tunnelExitTitle', { lng: effectiveLang }),
            i18n.t('autoEvents.tunnelExitSub', { lng: effectiveLang }),
            '#F59E0B',
            'sunny',
            3800
          );
        } else if (evt === 'return_france') {
          void safeHapticNotification(Haptics.NotificationFeedbackType.Success);
          if (autoLanguage) await animateLanguageSwitch('fr');
          showBannerEvent(
            'return_france',
            i18n.t('autoEvents.returnFranceTitle', { lng: 'fr' }),
            i18n.t('autoEvents.returnFranceSub', { lng: 'fr' }),
            '#16A34A',
            'flag',
            4500
          );
        } else if (evt === 'turbulence') {
          await startTurbulenceWaveEffect(effectiveLang);
        }
      }
    },
    [autoLanguage, language, animateLanguageSwitch, showBannerEvent, startTurbulenceWaveEffect]
  );

  const startWatchingGps = useCallback(async (): Promise<boolean> => {
    try {
      const enabled = await Location.hasServicesEnabledAsync();
      if (!enabled) {
        setGpsPermissionStatus('denied');
        return false;
      }

      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setGpsPermissionStatus('denied');
        return false;
      }

      setGpsPermissionStatus('granted');
      locationSubRef.current?.remove();

      const initial = await Location.getLastKnownPositionAsync();
      if (initial) {
        const res = managerRef.current.processGpsFix({
          latitude: initial.coords.latitude,
          longitude: initial.coords.longitude,
          accuracy: initial.coords.accuracy ?? null,
          speedMps: initial.coords.speed ?? null,
          timestamp: initial.timestamp || Date.now(),
        });
        await handleTransitionResult(res);
      }

      locationSubRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 2000,
          distanceInterval: 10,
        },
        (loc) => {
          const res = managerRef.current.processGpsFix({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            accuracy: loc.coords.accuracy ?? null,
            speedMps: loc.coords.speed ?? null,
            timestamp: loc.timestamp || Date.now(),
          });
          void handleTransitionResult(res);
        }
      );

      return true;
    } catch {
      setGpsPermissionStatus('denied');
      return false;
    }
  }, [handleTransitionResult]);

  // Monitor existing permission silently at startup
  useEffect(() => {
    if (!ready) return;
    let active = true;
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (active && perm.status === 'granted') {
          await startWatchingGps();
        } else if (active && perm.status === 'denied') {
          setGpsPermissionStatus('denied');
        }
      } catch {
        // Ignore on unsupported platforms
      }
    })();
    return () => {
      active = false;
    };
  }, [ready, startWatchingGps]);

  // Periodically check GPS freshness whenever permission is granted (detects signal loss & estimates tunnel movement when active)
  useEffect(() => {
    if (!ready) return;
    if (snapshot.journeyStatus !== 'active' && gpsPermissionStatus !== 'granted') return;
    const interval = setInterval(() => {
      const res = managerRef.current.evaluateSignalHealth(Date.now());
      setSnapshot(res.snapshot);
      if (res.newlyTriggeredEvents.length > 0 || res.stageChanged) {
        void handleTransitionResult(res);
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [ready, snapshot.journeyStatus, gpsPermissionStatus, handleTransitionResult]);

  // Automatic sync when connectivity transitions to online
  const triggerSyncNow = useCallback(async () => {
    const result = await syncPendingDataIfOnline(network.effectiveOnline);
    if (!result.skippedOffline && result.syncedCount > 0) {
      if (result.syncedAt) setLastSyncAt(result.syncedAt);
      await refreshLocalData();
      showToast(t('autoEvents.syncSuccess', { count: result.syncedCount }));
    } else {
      const pending = await getPendingSyncItems();
      setPendingSyncCount(pending.length);
    }
    return result.syncedCount;
  }, [network.effectiveOnline, refreshLocalData, showToast, t]);

  useEffect(() => {
    if (!ready) return;
    const wasOnline = prevOnlineRef.current;
    prevOnlineRef.current = network.effectiveOnline;

    if (network.effectiveOnline && (wasOnline === false || wasOnline === null)) {
      void triggerSyncNow();
    }
  }, [ready, network.effectiveOnline, triggerSyncNow]);

  const setPlayerName = useCallback(async (name: string) => {
    const cleaned = name.trim() || DEFAULT_PREFERENCES.playerName;
    setPlayerNameState(cleaned);
    await savePlayerName(cleaned);
  }, []);

  const setLanguageManual = useCallback(
    async (lang: AppLanguage) => {
      await animateLanguageSwitch(lang);
    },
    [animateLanguageSwitch]
  );

  const setAutoLanguage = useCallback(async (enabled: boolean) => {
    setAutoLanguageState(enabled);
    await saveAutoLanguagePref(enabled);
  }, []);

  const setThemeMode = useCallback(async (mode: ThemeMode) => {
    setThemeModeState(mode);
    await saveThemeModePref(mode);
  }, []);

  const setSimulatedOffline = useCallback(async (simulated: boolean) => {
    setSimulatedOfflineState(simulated);
    await saveSimulatedOfflinePref(simulated);
  }, []);

  const setSimulatedDegraded = useCallback(async (simulated: boolean) => {
    setSimulatedDegradedState(simulated);
    await saveSimulatedDegradedPref(simulated);
  }, []);

  const persistSnapshotPlan = useCallback(async (snap: JourneySnapshot) => {
    await saveJourneyPlan(
      {
        departure: snap.departure,
        destination: snap.destination,
        confirmed: snap.journeyStatus === 'active' || snap.journeyStatus === 'paused',
      },
      snap.currentStageId
    );
  }, []);

  const setDeparturePoint = useCallback(
    async (point: GeoPoint) => {
      const snap = managerRef.current.setDeparture(point);
      setSnapshot(snap);
      await persistSnapshotPlan(snap);
    },
    [persistSnapshotPlan]
  );

  const setDestinationPoint = useCallback(
    async (point: GeoPoint) => {
      const snap = managerRef.current.setDestination(point);
      setSnapshot(snap);
      await persistSnapshotPlan(snap);
    },
    [persistSnapshotPlan]
  );

  const swapDepartureDestination = useCallback(async () => {
    const cur = managerRef.current.getSnapshot();
    if (!cur.departure || !cur.destination) return;
    const snap = managerRef.current.setUserRoute(cur.destination, cur.departure, false);
    setSnapshot(snap);
    await persistSnapshotPlan(snap);
  }, [persistSnapshotPlan]);

  const selectCurrentGpsAsDeparture = useCallback(async (): Promise<boolean> => {
    const granted = await startWatchingGps();
    if (!granted) return false;
    try {
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const point: GeoPoint = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        label: 'GPS',
      };
      const snap = managerRef.current.setDeparture(point);
      setSnapshot(snap);
      await persistSnapshotPlan(snap);
      return true;
    } catch {
      const last = managerRef.current.getSnapshot().lastKnownGpsFix;
      if (last) {
        const snap = managerRef.current.setDeparture({
          latitude: last.latitude,
          longitude: last.longitude,
          label: 'GPS',
        });
        setSnapshot(snap);
        await persistSnapshotPlan(snap);
        return true;
      }
      return false;
    }
  }, [persistSnapshotPlan, startWatchingGps]);

  const confirmAndStartJourney = useCallback(async () => {
    await startWatchingGps();
    const snap = managerRef.current.confirmAndStart();
    setSnapshot(snap);
    void safeHapticImpact(Haptics.ImpactFeedbackStyle.Light);
    await persistSnapshotPlan(snap);
  }, [persistSnapshotPlan, startWatchingGps]);

  const pauseJourney = useCallback(() => {
    const snap = managerRef.current.pauseJourney();
    setSnapshot(snap);
    void persistSnapshotPlan(snap);
  }, [persistSnapshotPlan]);

  const resumeJourney = useCallback(() => {
    const snap = managerRef.current.resumeJourney();
    setSnapshot(snap);
    void persistSnapshotPlan(snap);
  }, [persistSnapshotPlan]);

  const resetJourney = useCallback(
    async (clearPoints = false) => {
      setIsTurbulenceActive(false);
      if (turbulenceTimerRef.current) clearTimeout(turbulenceTimerRef.current);
      if (hapticIntervalRef.current) clearInterval(hapticIntervalRef.current);
      dismissBannerEvent();
      const snap = managerRef.current.resetJourney(clearPoints);
      setSnapshot(snap);
      await persistSnapshotPlan(snap);
    },
    [dismissBannerEvent, persistSnapshotPlan]
  );

  const dispatchTrustedEventSignal = useCallback(
    async (event: SimulationEventKind) => {
      const res = managerRef.current.dispatchTrustedEventSignal(event);
      await handleTransitionResult(res);
    },
    [handleTransitionResult]
  );

  const triggerManualTestEvent = useCallback(
    async (event: SimulationEventKind) => {
      if (event === 'tunnel_entry' && themeMode !== 'auto') {
        setThemeModeState('auto');
        await saveThemeModePref('auto');
      }
      if ((event === 'uk_border' || event === 'return_france') && !autoLanguage) {
        setAutoLanguageState(true);
        await saveAutoLanguagePref(true);
      }
      const res = managerRef.current.triggerManualTestEvent(event);
      await handleTransitionResult(res);
    },
    [autoLanguage, handleTransitionResult, themeMode]
  );

  const simulateGpsFixForTesting = useCallback(
    async (fix: GpsFix) => {
      const res = managerRef.current.processGpsFix(fix);
      await handleTransitionResult(res);
    },
    [handleTransitionResult]
  );

  const simulateGpsSignalDropForTesting = useCallback(() => {
    // Force stale timestamp check on existing fix to simulate losing GPS inside tunnel
    const cur = managerRef.current.getSnapshot();
    const res = managerRef.current.evaluateSignalHealth(
      (cur.lastKnownGpsFix?.timestamp ?? Date.now()) + 15_000
    );
    setSnapshot(res.snapshot);
  }, []);

  const applyDemoStepEffects = useCallback(
    async (stepIdx: number) => {
      const clamped = Math.max(0, Math.min(DEMO_STEPS.length - 1, stepIdx));
      const step = DEMO_STEPS[clamped];
      setDemoStepIndex(clamped);

      if (step.eventKey === 'departure') {
        setIsTurbulenceActive(false);
        dismissBannerEvent();
        if (autoLanguage && language !== 'fr') {
          await animateLanguageSwitch('fr');
        }
        return;
      }

      if (step.eventKey === 'turbulence') {
        await startTurbulenceWaveEffect(language);
        return;
      }

      if (step.eventKey === 'tunnel_entry') {
        setIsTurbulenceActive(false);
        if (themeMode !== 'auto') {
          setThemeModeState('auto');
          await saveThemeModePref('auto');
        }
        void safeHapticImpact(Haptics.ImpactFeedbackStyle.Medium);
        showBannerEvent(
          'tunnel_entry',
          i18n.t('autoEvents.tunnelEntryTitle', { lng: language }),
          i18n.t('autoEvents.tunnelEntrySub', { lng: language }),
          '#22C1DC',
          'subway',
          4200
        );
        return;
      }

      if (step.eventKey === 'uk_border') {
        setIsTurbulenceActive(false);
        void safeHapticNotification(Haptics.NotificationFeedbackType.Success);
        await animateLanguageSwitch('en');
        showBannerEvent(
          'uk_border',
          i18n.t('autoEvents.ukBorderTitle', { lng: 'en' }),
          i18n.t('autoEvents.ukBorderSub', { lng: 'en' }),
          '#2563EB',
          'shield-checkmark',
          4200
        );
        return;
      }

      if (step.eventKey === 'return_france') {
        setIsTurbulenceActive(false);
        void safeHapticNotification(Haptics.NotificationFeedbackType.Success);
        await animateLanguageSwitch('fr');
        showBannerEvent(
          'return_france',
          i18n.t('autoEvents.returnFranceTitle', { lng: 'fr' }),
          i18n.t('autoEvents.returnFranceSub', { lng: 'fr' }),
          '#16A34A',
          'flag',
          4500
        );
      }
    },
    [
      animateLanguageSwitch,
      autoLanguage,
      dismissBannerEvent,
      language,
      showBannerEvent,
      startTurbulenceWaveEffect,
      themeMode,
    ]
  );

  const setDemoMode = useCallback(
    async (mode: 'real_gps' | 'simulation') => {
      setDemoModeState(mode);
      if (mode === 'real_gps') {
        setDemoPlaying(false);
        setDemoAutoPlay(false);
        setIsTurbulenceActive(false);
        dismissBannerEvent();
      } else {
        await applyDemoStepEffects(demoStepIndex);
      }
    },
    [applyDemoStepEffects, demoStepIndex, dismissBannerEvent]
  );

  const demoNextEvent = useCallback(async () => {
    const next = Math.min(DEMO_STEPS.length - 1, demoStepIndex + 1);
    await applyDemoStepEffects(next);
    if (next >= DEMO_STEPS.length - 1) {
      setDemoAutoPlay(false);
      setDemoPlaying(false);
    }
  }, [applyDemoStepEffects, demoStepIndex]);

  const demoPrevEvent = useCallback(async () => {
    const prev = Math.max(0, demoStepIndex - 1);
    await applyDemoStepEffects(prev);
  }, [applyDemoStepEffects, demoStepIndex]);

  const demoTogglePlay = useCallback(() => {
    setDemoPlaying((p) => {
      const next = !p;
      if (next) setDemoAutoPlay(true);
      else setDemoAutoPlay(false);
      return next;
    });
  }, []);

  const demoToggleAutoPlay = useCallback(() => {
    const next = !demoAutoPlay;
    setDemoAutoPlay(next);
    setDemoPlaying(next);
    if (next && demoStepIndex === 0) {
      void applyDemoStepEffects(1);
    }
  }, [demoAutoPlay, demoStepIndex, applyDemoStepEffects]);

  const demoReset = useCallback(async () => {
    setDemoPlaying(false);
    setDemoAutoPlay(false);
    if (turbulenceTimerRef.current) clearTimeout(turbulenceTimerRef.current);
    if (hapticIntervalRef.current) clearInterval(hapticIntervalRef.current);
    await applyDemoStepEffects(0);
  }, [applyDemoStepEffects]);

  const demoJumpToStep = useCallback(
    async (stepIndex: number) => {
      await applyDemoStepEffects(stepIndex);
    },
    [applyDemoStepEffects]
  );

  // Auto Play timer strictly for Simulation Mode (never touches Real GPS state)
  useEffect(() => {
    if (demoMode !== 'simulation' || !demoAutoPlay || !demoPlaying) return;
    if (demoStepIndex >= DEMO_STEPS.length - 1) {
      return;
    }

    const timer = setTimeout(() => {
      void demoNextEvent();
    }, 4500);
    return () => clearTimeout(timer);
  }, [demoMode, demoAutoPlay, demoPlaying, demoStepIndex, demoNextEvent]);

  const runPreloadPack = useCallback(async () => {
    const pack = await preloadOfflineMissionPack();
    setOfflinePack(pack);
    await refreshLocalData();
    return pack;
  }, [refreshLocalData]);

  const saveScore = useCallback(
    async (params: {
      gameType: GameType;
      score: number;
      maxScore: number;
      durationSec: number;
      metadata?: Record<string, unknown>;
    }) => {
      await recordGameScore({ ...params, playerName });
      await refreshLocalData();
      if (network.effectiveOnline) await triggerSyncNow();
    },
    [playerName, refreshLocalData, network.effectiveOnline, triggerSyncNow]
  );

  const toggleActivityDone = useCallback(
    async (activityId: string, completed: boolean) => {
      await toggleFamilyActivity(activityId, completed);
      await refreshLocalData();
      if (completed && network.effectiveOnline) await triggerSyncNow();
    },
    [refreshLocalData, network.effectiveOnline, triggerSyncNow]
  );

  const isSim = demoMode === 'simulation';
  const simStep = DEMO_STEPS[demoStepIndex];
  const simTravelledKm = Number(
    (DEMO_ROUTE_DATA.totalDistanceKm * simStep.progressRatio).toFixed(1)
  );
  const simRemainingKm = Number(
    Math.max(0, DEMO_ROUTE_DATA.totalDistanceKm - simTravelledKm).toFixed(1)
  );

  const value: MissionContextValue = {
    ready,
    theme,
    themeMode,
    themeAnim,
    languageAnim,
    language,
    autoLanguage,
    playerName,
    journeyStatus: isSim
      ? demoStepIndex >= DEMO_STEPS.length - 1
        ? 'completed'
        : demoPlaying
          ? 'active'
          : 'ready'
      : snapshot.journeyStatus,
    departure: isSim ? TERMINAL_COORDINATES.franceCoquelles : snapshot.departure,
    destination: isSim ? TERMINAL_COORDINATES.ukFolkestone : snapshot.destination,
    fullRoute: isSim ? DEMO_ROUTE_DATA.fullRoute : snapshot.fullRoute,
    tunnelSegment: isSim ? DEMO_ROUTE_DATA.tunnelSegment : snapshot.tunnelSegment,
    crossesTunnel: isSim ? true : snapshot.crossesTunnel,
    travelDirection: isSim
      ? demoStepIndex >= 4
        ? 'uk_to_fr'
        : 'fr_to_uk'
      : snapshot.travelDirection,
    currentStageId: isSim ? simStep.stageId : snapshot.currentStageId,
    gpsState: isSim ? 'SIMULATION' : snapshot.gpsState,
    gpsPermissionStatus,
    locationZone: isSim ? simStep.locationZone : snapshot.locationZone,
    currentPosition: isSim ? simStep.targetPosition : snapshot.currentPosition,
    lastKnownGpsFix: snapshot.lastKnownGpsFix,
    distanceTravelledKm: isSim ? simTravelledKm : snapshot.distanceTravelledKm,
    remainingDistanceKm: isSim ? simRemainingKm : snapshot.remainingDistanceKm,
    totalDistanceKm: isSim ? DEMO_ROUTE_DATA.totalDistanceKm : snapshot.totalDistanceKm,
    progressRatio: isSim ? simStep.progressRatio : snapshot.progressRatio,
    depthMeters: isSim ? simStep.depthMeters : snapshot.depthMeters,
    isTurbulenceActive,
    demoMode,
    demoStepIndex,
    demoAutoPlay,
    demoPlaying,
    network,
    offlinePack,
    pendingSyncCount,
    lastSyncAt,
    scores,
    activities,
    facts,
    toastMessage,
    activeBannerEvent,
    setPlayerName,
    setLanguageManual,
    setAutoLanguage,
    setThemeMode,
    setSimulatedOffline,
    setSimulatedDegraded,
    setDeparturePoint,
    setDestinationPoint,
    swapDepartureDestination,
    selectCurrentGpsAsDeparture,
    requestGpsPermission: startWatchingGps,
    confirmAndStartJourney,
    pauseJourney,
    resumeJourney,
    resetJourney,
    dispatchTrustedEventSignal,
    triggerManualTestEvent,
    simulateGpsFixForTesting,
    simulateGpsSignalDropForTesting,
    setDemoMode,
    demoNextEvent,
    demoPrevEvent,
    demoTogglePlay,
    demoToggleAutoPlay,
    demoReset,
    demoJumpToStep,
    runPreloadPack,
    saveScore,
    toggleActivityDone,
    triggerSyncNow,
    dismissToast,
    dismissBannerEvent,
  };

  return <MissionContext.Provider value={value}>{children}</MissionContext.Provider>;
}

export function useMission(): MissionContextValue {
  const ctx = useContext(MissionContext);
  if (!ctx) throw new Error('useMission must be used inside MissionProvider');
  return ctx;
}
