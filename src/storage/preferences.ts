import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  AppLanguage,
  CrossingStageId,
  MissionPreferences,
  OfflinePackStatus,
  SavedJourneyPlan,
  ThemeMode,
} from '@/types/mission';

const KEYS = {
  PLAYER_NAME: '@getlink/player_name',
  LANGUAGE: '@getlink/language',
  AUTO_LANGUAGE: '@getlink/auto_language',
  THEME_MODE: '@getlink/theme_mode',
  CURRENT_STAGE: '@getlink/current_stage',
  JOURNEY_PLAN: '@getlink/journey_plan',
  SIMULATED_OFFLINE: '@getlink/simulated_offline',
  SIMULATED_DEGRADED: '@getlink/simulated_degraded',
  LAST_SYNC_AT: '@getlink/last_sync_at',
  OFFLINE_PACK: '@getlink/offline_pack',
} as const;

export const DEFAULT_OFFLINE_PACK: OfflinePackStatus = {
  offlineReady: false,
  packVersion: 0,
  preloadedAt: null,
  totalQuestions: 0,
  totalActivities: 0,
  totalFacts: 0,
};

export const DEFAULT_JOURNEY_PLAN: SavedJourneyPlan = {
  departure: null,
  destination: null,
  confirmed: false,
};

export const DEFAULT_PREFERENCES: MissionPreferences = {
  playerName: 'Famille Exploratrice',
  language: 'fr',
  autoLanguage: true,
  themeMode: 'auto',
  currentStage: 'calais_terminal',
  journeyPlan: DEFAULT_JOURNEY_PLAN,
  simulatedOffline: false,
  simulatedDegraded: false,
  lastSyncAt: null,
  offlinePack: DEFAULT_OFFLINE_PACK,
};

export async function loadMissionPreferences(): Promise<MissionPreferences> {
  try {
    const pairs = await AsyncStorage.multiGet(Object.values(KEYS));
    const map = new Map<string, string | null>(pairs);

    const language = (map.get(KEYS.LANGUAGE) as AppLanguage | null) ?? DEFAULT_PREFERENCES.language;
    const autoLangRaw = map.get(KEYS.AUTO_LANGUAGE);
    const themeMode = (map.get(KEYS.THEME_MODE) as ThemeMode | null) ?? DEFAULT_PREFERENCES.themeMode;
    const currentStage =
      (map.get(KEYS.CURRENT_STAGE) as CrossingStageId | null) ?? DEFAULT_PREFERENCES.currentStage;
    const journeyRaw = map.get(KEYS.JOURNEY_PLAN);
    const simOfflineRaw = map.get(KEYS.SIMULATED_OFFLINE);
    const simDegradedRaw = map.get(KEYS.SIMULATED_DEGRADED);
    const packRaw = map.get(KEYS.OFFLINE_PACK);

    let offlinePack = DEFAULT_OFFLINE_PACK;
    if (packRaw) {
      try {
        offlinePack = { ...DEFAULT_OFFLINE_PACK, ...JSON.parse(packRaw) };
      } catch {
        offlinePack = DEFAULT_OFFLINE_PACK;
      }
    }

    let journeyPlan = DEFAULT_JOURNEY_PLAN;
    if (journeyRaw) {
      try {
        journeyPlan = { ...DEFAULT_JOURNEY_PLAN, ...JSON.parse(journeyRaw) };
      } catch {
        journeyPlan = DEFAULT_JOURNEY_PLAN;
      }
    }

    return {
      playerName: map.get(KEYS.PLAYER_NAME) || DEFAULT_PREFERENCES.playerName,
      language: language === 'en' ? 'en' : 'fr',
      autoLanguage: autoLangRaw !== null && autoLangRaw !== undefined ? autoLangRaw === 'true' : true,
      themeMode: themeMode === 'dark' || themeMode === 'light' ? themeMode : 'auto',
      currentStage,
      journeyPlan,
      simulatedOffline: simOfflineRaw === 'true',
      simulatedDegraded: simDegradedRaw === 'true',
      lastSyncAt: map.get(KEYS.LAST_SYNC_AT) ?? null,
      offlinePack,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function savePreferenceValue(
  key: keyof typeof KEYS,
  value: string | number | boolean | object | null
): Promise<void> {
  const storageKey = KEYS[key];
  if (value === null) {
    await AsyncStorage.removeItem(storageKey);
    return;
  }
  const serialized =
    typeof value === 'object' ? JSON.stringify(value) : String(value);
  await AsyncStorage.setItem(storageKey, serialized);
}

export async function savePlayerName(name: string): Promise<void> {
  await savePreferenceValue('PLAYER_NAME', name.trim() || DEFAULT_PREFERENCES.playerName);
}

export async function saveLanguagePref(language: AppLanguage): Promise<void> {
  await savePreferenceValue('LANGUAGE', language);
}

export async function saveAutoLanguagePref(enabled: boolean): Promise<void> {
  await savePreferenceValue('AUTO_LANGUAGE', enabled);
}

export async function saveThemeModePref(mode: ThemeMode): Promise<void> {
  await savePreferenceValue('THEME_MODE', mode);
}

export async function saveJourneyPlan(plan: SavedJourneyPlan, stage: CrossingStageId): Promise<void> {
  await AsyncStorage.multiSet([
    [KEYS.JOURNEY_PLAN, JSON.stringify(plan)],
    [KEYS.CURRENT_STAGE, stage],
  ]);
}

export async function saveSimulatedOfflinePref(simulated: boolean): Promise<void> {
  await savePreferenceValue('SIMULATED_OFFLINE', simulated);
}

export async function saveSimulatedDegradedPref(simulated: boolean): Promise<void> {
  await savePreferenceValue('SIMULATED_DEGRADED', simulated);
}

export async function saveLastSyncAt(isoTimestamp: string): Promise<void> {
  await savePreferenceValue('LAST_SYNC_AT', isoTimestamp);
}

export async function saveOfflinePackStatus(status: OfflinePackStatus): Promise<void> {
  await savePreferenceValue('OFFLINE_PACK', status);
}
