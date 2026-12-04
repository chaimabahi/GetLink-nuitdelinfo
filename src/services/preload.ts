import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  EUROTUNNEL_GEOFENCES,
  TERMINAL_COORDINATES,
  TUNNEL_CORRIDOR_WAYPOINTS,
} from '@/constants/crossing';
import { initializeAndSeedDatabase } from '@/db/database';
import { saveOfflinePackStatus } from '@/storage/preferences';
import type { OfflinePackStatus } from '@/types/mission';

const OFFLINE_MAP_CACHE_KEY = '@getlink/offline_map_cache';

/**
 * Preloads and verifies all offline mission data (SQLite questions/activities/facts)
 * AND offline map geofence & tunnel corridor geometry before departure.
 */
export async function preloadOfflineMissionPack(): Promise<OfflinePackStatus> {
  const dbStatus = await initializeAndSeedDatabase();

  const mapCachePayload = {
    terminals: TERMINAL_COORDINATES,
    geofences: EUROTUNNEL_GEOFENCES,
    tunnelWaypoints: TUNNEL_CORRIDOR_WAYPOINTS,
    cachedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(OFFLINE_MAP_CACHE_KEY, JSON.stringify(mapCachePayload));

  const status: OfflinePackStatus = {
    ...dbStatus,
    offlineMapReady: true,
    totalWaypoints: TUNNEL_CORRIDOR_WAYPOINTS.length,
  };
  await saveOfflinePackStatus(status);
  return status;
}
