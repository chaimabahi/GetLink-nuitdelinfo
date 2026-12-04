export type AppLanguage = 'fr' | 'en';

export type ThemeMode = 'auto' | 'light' | 'dark';

export type TravelDirection = 'fr_to_uk' | 'uk_to_fr';

export type CrossingStageId =
  | 'calais_terminal'
  | 'uk_border'
  | 'tunnel_entry'
  | 'midpoint'
  | 'folkestone_exit'
  | 'return_france';

export type SimulationEventKind =
  | 'uk_border'
  | 'tunnel_entry'
  | 'turbulence'
  | 'folkestone_exit'
  | 'return_france';

export type LocationZoneStatus =
  | 'DEPARTURE_ZONE'
  | 'FRANCE'
  | 'APPROACHING_TUNNEL'
  | 'INSIDE_TUNNEL'
  | 'UK'
  | 'ARRIVED';

export type GpsTrackingState =
  | 'GPS_ACTIVE'
  | 'GPS_SIGNAL_LOST'
  | 'ESTIMATED_POSITION'
  | 'SIMULATION';

export type JourneyStatus =
  | 'selecting'
  | 'ready'
  | 'active'
  | 'paused'
  | 'completed';

export type ConnectionTier = 'online' | 'degraded' | 'offline';

export interface GeoPoint {
  latitude: number;
  longitude: number;
  label?: string;
}

export interface GpsFix {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  speedMps: number | null;
  timestamp: number;
}

export interface CrossingStage {
  id: CrossingStageId;
  order: number;
  kmMarker: number;
  depthMeters: number;
  autoLanguage: AppLanguage | null;
  autoDarkMode: boolean;
  icon: string;
}

export interface SimulationBannerEvent {
  id: string;
  kind: SimulationEventKind;
  title: string;
  subtitle: string;
  accentColor: string;
  icon: string;
  durationMs: number;
}

export type QuizCategory = 'absurd' | 'what_if' | 'travel_humor' | 'random';
export type GameType = 'quiz' | 'memory' | 'shuttle_pilot';
export type ActivityType = 'laugh' | 'voice' | 'story' | 'observation';

export interface QuizQuestion {
  id: string;
  category: QuizCategory;
  difficulty: 'easy' | 'medium';
  questionFr: string;
  questionEn: string;
  optionsFr: string[];
  optionsEn: string[];
  correctIndex: number;
  explanationFr: string;
  explanationEn: string;
  points: number;
}

export interface FamilyActivity {
  id: string;
  type: ActivityType;
  titleFr: string;
  titleEn: string;
  descriptionFr: string;
  descriptionEn: string;
  clueFr: string; // Used for funny objective (FR)
  clueEn: string; // Used for funny objective (EN)
  durationSec: number;
  points: number;
  minAge: number;
  completed?: boolean;
  completedAt?: string | null;
  synced?: boolean;
}

export interface TunnelFact {
  id: string;
  kmMarker: number;
  depthMeters: number;
  titleFr: string;
  titleEn: string;
  bodyFr: string;
  bodyEn: string;
  icon: string;
}

export interface GameScoreRecord {
  id: string;
  gameType: GameType;
  playerName: string;
  score: number;
  maxScore: number;
  durationSec: number;
  metadata: Record<string, unknown>;
  playedAt: string;
  synced: boolean;
}

export interface SyncQueueItem {
  id: string;
  entityType: 'game_score' | 'activity_progress';
  entityId: string;
  payload: string;
  createdAt: string;
  status: 'pending' | 'synced';
  syncedAt: string | null;
}

export interface OfflinePackStatus {
  offlineReady: boolean;
  packVersion: number;
  preloadedAt: string | null;
  totalQuestions: number;
  totalActivities: number;
  totalFacts: number;
  offlineMapReady?: boolean;
  totalWaypoints?: number;
}

export interface SavedJourneyPlan {
  departure: GeoPoint | null;
  destination: GeoPoint | null;
  confirmed: boolean;
}

export interface MissionPreferences {
  playerName: string;
  language: AppLanguage;
  autoLanguage: boolean;
  themeMode: ThemeMode;
  currentStage: CrossingStageId;
  journeyPlan: SavedJourneyPlan;
  simulatedOffline: boolean;
  simulatedDegraded: boolean;
  lastSyncAt: string | null;
  offlinePack: OfflinePackStatus;
}
