import * as Network from 'expo-network';
import { getPendingSyncItems, markPendingItemsSynced } from '@/db/database';
import { saveLastSyncAt } from '@/storage/preferences';
import type { ConnectionTier } from '@/types/mission';

export interface EffectiveNetworkStatus {
  deviceConnected: boolean;
  internetReachable: boolean;
  networkType: string;
  simulatedOffline: boolean;
  simulatedDegraded: boolean;
  effectiveOnline: boolean;
  connectionTier: ConnectionTier;
}

export function evaluateNetworkOnline(
  state: Network.NetworkState,
  simulatedOffline: boolean,
  simulatedDegraded = false
): EffectiveNetworkStatus {
  const deviceConnected = Boolean(state.isConnected);

  let connectionTier: ConnectionTier = 'online';
  if (simulatedOffline || !deviceConnected) {
    connectionTier = 'offline';
  } else if (simulatedDegraded || state.isInternetReachable === false) {
    connectionTier = 'degraded';
  }

  return {
    deviceConnected,
    internetReachable: connectionTier === 'online',
    networkType: String(state.type ?? Network.NetworkStateType.UNKNOWN),
    simulatedOffline,
    simulatedDegraded,
    effectiveOnline: connectionTier === 'online',
    connectionTier,
  };
}

export async function getLiveNetworkStatus(
  simulatedOffline: boolean,
  simulatedDegraded = false
): Promise<EffectiveNetworkStatus> {
  const state = await Network.getNetworkStateAsync();
  return evaluateNetworkOnline(state, simulatedOffline, simulatedDegraded);
}

export interface SyncResult {
  syncedCount: number;
  skippedOffline: boolean;
  syncedAt: string | null;
}

/**
 * Synchronizes locally queued SQLite scores & family activity completions
 * once Internet connectivity is confirmed. Never blocks or fails offline or degraded.
 */
export async function syncPendingDataIfOnline(
  effectiveOnline: boolean
): Promise<SyncResult> {
  if (!effectiveOnline) {
    return { syncedCount: 0, skippedOffline: true, syncedAt: null };
  }

  const pending = await getPendingSyncItems();
  if (pending.length === 0) {
    return { syncedCount: 0, skippedOffline: false, syncedAt: null };
  }

  const syncedCount = await markPendingItemsSynced();
  const syncedAt = new Date().toISOString();
  await saveLastSyncAt(syncedAt);

  return {
    syncedCount,
    skippedOffline: false,
    syncedAt,
  };
}
