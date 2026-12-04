import type {
  CrossingStage,
  CrossingStageId,
  GeoPoint,
  LocationZoneStatus,
  TravelDirection,
} from '@/types/mission';

export const TOTAL_TUNNEL_KM = 50.5;
export const TURBULENCE_DURATION_MS = 4200;
export const GPS_SIGNAL_TIMEOUT_MS = 10_000;
export const GPS_ACCURACY_MAX_METERS = 120;
export const ARRIVAL_RADIUS_KM = 0.35;

/**
 * Configured Eurotunnel geographical reference terminals and geofence zones.
 * Tunnel entrance and border events only trigger inside these explicit zones,
 * preventing false positives near ordinary road tunnels elsewhere.
 */
export const TERMINAL_COORDINATES = {
  franceCoquelles: {
    latitude: 50.936315,
    longitude: 1.814964,
    label: 'Coquelles (France)',
  },
  ukFolkestone: {
    latitude: 51.093389,
    longitude: 1.119278,
    label: 'Folkestone (UK)',
  },
} as const;

export const EUROTUNNEL_GEOFENCES = {
  ukBorderControlAtCalais: {
    center: { latitude: 50.9435, longitude: 1.792 },
    radiusKm: 1.3,
  },
  frenchTunnelPortal: {
    center: { latitude: 50.931, longitude: 1.751 },
    radiusKm: 1.6,
  },
  underseaMidpoint: {
    center: { latitude: 51.0125, longitude: 1.472 },
    radiusKm: 7.0,
  },
  ukTunnelPortal: {
    center: { latitude: 51.094, longitude: 1.158 },
    radiusKm: 1.6,
  },
  frenchArrivalZone: {
    center: { latitude: 50.936315, longitude: 1.814964 },
    radiusKm: 2.0,
  },
  ukArrivalZone: {
    center: { latitude: 51.093389, longitude: 1.119278 },
    radiusKm: 2.0,
  },
} as const;

export const TUNNEL_CORRIDOR_WAYPOINTS: GeoPoint[] = [
  { latitude: 50.931, longitude: 1.751, label: 'FR Portal' },
  { latitude: 50.972, longitude: 1.615 },
  { latitude: 51.0125, longitude: 1.472, label: 'Midpoint (-75m)' },
  { latitude: 51.056, longitude: 1.312 },
  { latitude: 51.094, longitude: 1.158, label: 'UK Portal' },
];

export const CROSSING_STAGES: CrossingStage[] = [
  {
    id: 'calais_terminal',
    order: 0,
    kmMarker: 0,
    depthMeters: 0,
    autoLanguage: 'fr',
    autoDarkMode: false,
    icon: 'car-sport',
  },
  {
    id: 'uk_border',
    order: 1,
    kmMarker: 1.5,
    depthMeters: 0,
    autoLanguage: 'en', // FR -> EN at British Border Control
    autoDarkMode: false,
    icon: 'shield-checkmark',
  },
  {
    id: 'tunnel_entry',
    order: 2,
    kmMarker: 5,
    depthMeters: -25,
    autoLanguage: null,
    autoDarkMode: true, // Auto dark mode at configured tunnel zone
    icon: 'subway',
  },
  {
    id: 'midpoint',
    order: 3,
    kmMarker: 25.2,
    depthMeters: -75,
    autoLanguage: null,
    autoDarkMode: true,
    icon: 'water',
  },
  {
    id: 'folkestone_exit',
    order: 4,
    kmMarker: 48,
    depthMeters: -5,
    autoLanguage: null,
    autoDarkMode: false, // Light mode restored on exit
    icon: 'sunny',
  },
  {
    id: 'return_france',
    order: 5,
    kmMarker: 50.5,
    depthMeters: 0,
    autoLanguage: 'fr', // EN -> FR on arrival in France
    autoDarkMode: false,
    icon: 'flag',
  },
];

export function getStageById(stageId: CrossingStageId): CrossingStage {
  return CROSSING_STAGES.find((s) => s.id === stageId) ?? CROSSING_STAGES[0];
}

export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;

  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function inferTravelDirection(
  departure: GeoPoint,
  destination: GeoPoint
): TravelDirection {
  const depToFr = haversineDistanceKm(departure, TERMINAL_COORDINATES.franceCoquelles);
  const destToUk = haversineDistanceKm(destination, TERMINAL_COORDINATES.ukFolkestone);
  const depToUk = haversineDistanceKm(departure, TERMINAL_COORDINATES.ukFolkestone);
  const destToFr = haversineDistanceKm(destination, TERMINAL_COORDINATES.franceCoquelles);

  if (depToUk + destToFr < depToFr + destToUk) {
    return 'uk_to_fr';
  }
  return 'fr_to_uk';
}

export function routeCrossesEurotunnel(
  departure: GeoPoint,
  destination: GeoPoint
): boolean {
  const direction = inferTravelDirection(departure, destination);
  if (direction === 'fr_to_uk') {
    return (
      haversineDistanceKm(departure, TERMINAL_COORDINATES.franceCoquelles) <= 60 &&
      haversineDistanceKm(destination, TERMINAL_COORDINATES.ukFolkestone) <= 60
    );
  }
  return (
    haversineDistanceKm(departure, TERMINAL_COORDINATES.ukFolkestone) <= 60 &&
    haversineDistanceKm(destination, TERMINAL_COORDINATES.franceCoquelles) <= 60
  );
}

/**
 * Builds the full route polyline from user's departure -> destination.
 * Includes the configured Eurotunnel undersea corridor when crossing the Channel.
 */
export function buildUserRoute(
  departure: GeoPoint,
  destination: GeoPoint
): { fullRoute: GeoPoint[]; tunnelSegment: GeoPoint[]; totalDistanceKm: number } {
  const crossesTunnel = routeCrossesEurotunnel(departure, destination);
  const direction = inferTravelDirection(departure, destination);

  if (!crossesTunnel) {
    const totalDistanceKm = Number(haversineDistanceKm(departure, destination).toFixed(2));
    return {
      fullRoute: [departure, destination],
      tunnelSegment: [],
      totalDistanceKm,
    };
  }

  const tunnelSegment =
    direction === 'fr_to_uk'
      ? TUNNEL_CORRIDOR_WAYPOINTS
      : [...TUNNEL_CORRIDOR_WAYPOINTS].reverse();

  const fullRoute = [departure, ...tunnelSegment, destination];
  let totalDistanceKm = 0;
  for (let i = 0; i < fullRoute.length - 1; i++) {
    totalDistanceKm += haversineDistanceKm(fullRoute[i], fullRoute[i + 1]);
  }

  return {
    fullRoute,
    tunnelSegment,
    totalDistanceKm: Number(totalDistanceKm.toFixed(2)),
  };
}

/**
 * Projects a GPS point onto a multi-segment route polyline to compute
 * exact distance travelled along the route, remaining distance, and ratio (0..1).
 */
export function projectPointOntoRoute(
  point: GeoPoint,
  route: GeoPoint[]
): {
  distanceTravelledKm: number;
  remainingDistanceKm: number;
  totalDistanceKm: number;
  progressRatio: number;
  projectedPoint: GeoPoint;
} {
  if (route.length < 2) {
    return {
      distanceTravelledKm: 0,
      remainingDistanceKm: 0,
      totalDistanceKm: 0,
      progressRatio: 0,
      projectedPoint: point,
    };
  }

  const segLengths: number[] = [];
  let totalKm = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const len = haversineDistanceKm(route[i], route[i + 1]);
    segLengths.push(len);
    totalKm += len;
  }

  if (totalKm <= 0.001) {
    return {
      distanceTravelledKm: 0,
      remainingDistanceKm: 0,
      totalDistanceKm: 0,
      progressRatio: 1,
      projectedPoint: route[route.length - 1],
    };
  }

  let bestDistToRoute = Infinity;
  let bestCumulativeKm = 0;
  let bestPoint = route[0];
  let prefixKm = 0;

  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i];
    const b = route[i + 1];
    const dx = b.longitude - a.longitude;
    const dy = b.latitude - a.latitude;
    const denom = dx * dx + dy * dy;
    let t = 0;
    if (denom > 1e-12) {
      t = ((point.longitude - a.longitude) * dx + (point.latitude - a.latitude) * dy) / denom;
      t = Math.max(0, Math.min(1, t));
    }

    const candidate: GeoPoint = {
      latitude: a.latitude + t * dy,
      longitude: a.longitude + t * dx,
    };
    const dist = haversineDistanceKm(point, candidate);
    if (dist < bestDistToRoute) {
      bestDistToRoute = dist;
      bestCumulativeKm = prefixKm + segLengths[i] * t;
      bestPoint = candidate;
    }
    prefixKm += segLengths[i];
  }

  const distanceTravelledKm = Number(bestCumulativeKm.toFixed(2));
  const directToEnd = haversineDistanceKm(point, route[route.length - 1]);
  const remainingAlongRoute = Math.max(0, totalKm - bestCumulativeKm);
  const remainingDistanceKm = Number(Math.min(remainingAlongRoute, directToEnd).toFixed(2));
  const progressRatio = Math.max(0, Math.min(1, bestCumulativeKm / totalKm));

  return {
    distanceTravelledKm,
    remainingDistanceKm,
    totalDistanceKm: Number(totalKm.toFixed(2)),
    progressRatio,
    projectedPoint: bestPoint,
  };
}

export function interpolatePointAlongRoute(
  route: GeoPoint[],
  distanceKm: number
): GeoPoint {
  if (route.length === 0) return TERMINAL_COORDINATES.franceCoquelles;
  if (route.length === 1 || distanceKm <= 0) return route[0];

  let remaining = distanceKm;
  for (let i = 0; i < route.length - 1; i++) {
    const segLen = haversineDistanceKm(route[i], route[i + 1]);
    if (remaining <= segLen && segLen > 0.0001) {
      const t = remaining / segLen;
      return {
        latitude: route[i].latitude + (route[i + 1].latitude - route[i].latitude) * t,
        longitude: route[i].longitude + (route[i + 1].longitude - route[i].longitude) * t,
      };
    }
    remaining -= segLen;
  }

  return route[route.length - 1];
}

export function evaluateEurotunnelZones(
  point: GeoPoint,
  direction: TravelDirection,
  hasEnteredTunnel: boolean,
  crossesTunnel: boolean
): {
  inUkBorderZone: boolean;
  inTunnelPortalZone: boolean;
  inUnderseaMidpointZone: boolean;
  inExitPortalZone: boolean;
  inFrenchArrivalZone: boolean;
  inUkArrivalZone: boolean;
  locationZone: LocationZoneStatus;
  depthMeters: number;
} {
  if (!crossesTunnel) {
    return {
      inUkBorderZone: false,
      inTunnelPortalZone: false,
      inUnderseaMidpointZone: false,
      inExitPortalZone: false,
      inFrenchArrivalZone: false,
      inUkArrivalZone: false,
      locationZone: 'DEPARTURE_ZONE',
      depthMeters: 0,
    };
  }

  const distUkBorder = haversineDistanceKm(
    point,
    EUROTUNNEL_GEOFENCES.ukBorderControlAtCalais.center
  );
  const distFrPortal = haversineDistanceKm(
    point,
    EUROTUNNEL_GEOFENCES.frenchTunnelPortal.center
  );
  const distMidpoint = haversineDistanceKm(
    point,
    EUROTUNNEL_GEOFENCES.underseaMidpoint.center
  );
  const distUkPortal = haversineDistanceKm(
    point,
    EUROTUNNEL_GEOFENCES.ukTunnelPortal.center
  );
  const distFrArrival = haversineDistanceKm(
    point,
    EUROTUNNEL_GEOFENCES.frenchArrivalZone.center
  );
  const distUkArrival = haversineDistanceKm(
    point,
    EUROTUNNEL_GEOFENCES.ukArrivalZone.center
  );

  // British border control happens at the terminal before boarding, NOT inside the tunnel
  const inUkBorderZone =
    !hasEnteredTunnel &&
    ((direction === 'fr_to_uk' &&
      distUkBorder <= EUROTUNNEL_GEOFENCES.ukBorderControlAtCalais.radiusKm) ||
      (direction === 'uk_to_fr' &&
        distUkArrival <= EUROTUNNEL_GEOFENCES.ukArrivalZone.radiusKm));

  const entryPortalDist = direction === 'fr_to_uk' ? distFrPortal : distUkPortal;
  const exitPortalDist = direction === 'fr_to_uk' ? distUkPortal : distFrPortal;

  const inTunnelPortalZone =
    entryPortalDist <= EUROTUNNEL_GEOFENCES.frenchTunnelPortal.radiusKm;
  const inUnderseaMidpointZone =
    distMidpoint <= EUROTUNNEL_GEOFENCES.underseaMidpoint.radiusKm;
  const inExitPortalZone =
    hasEnteredTunnel &&
    exitPortalDist <= EUROTUNNEL_GEOFENCES.ukTunnelPortal.radiusKm;

  const inFrenchArrivalZone =
    hasEnteredTunnel &&
    direction === 'uk_to_fr' &&
    distFrArrival <= EUROTUNNEL_GEOFENCES.frenchArrivalZone.radiusKm;
  const inUkArrivalZone =
    hasEnteredTunnel &&
    direction === 'fr_to_uk' &&
    distUkArrival <= EUROTUNNEL_GEOFENCES.ukArrivalZone.radiusKm;

  let locationZone: LocationZoneStatus = direction === 'fr_to_uk' ? 'FRANCE' : 'UK';
  let depthMeters = 0;

  if (inUnderseaMidpointZone) {
    locationZone = 'INSIDE_TUNNEL';
    depthMeters = -75;
  } else if (inTunnelPortalZone || (hasEnteredTunnel && !inExitPortalZone && !inFrenchArrivalZone && !inUkArrivalZone)) {
    locationZone = 'INSIDE_TUNNEL';
    depthMeters = -35;
  } else if (inUkBorderZone || entryPortalDist <= 4.0) {
    locationZone = 'APPROACHING_TUNNEL';
  } else if (inFrenchArrivalZone) {
    locationZone = 'FRANCE';
  } else if (inUkArrivalZone) {
    locationZone = 'UK';
  }

  return {
    inUkBorderZone,
    inTunnelPortalZone,
    inUnderseaMidpointZone,
    inExitPortalZone,
    inFrenchArrivalZone,
    inUkArrivalZone,
    locationZone,
    depthMeters,
  };
}
