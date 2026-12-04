import {
  EUROTUNNEL_GEOFENCES,
  TERMINAL_COORDINATES,
  buildUserRoute,
  interpolatePointAlongRoute,
} from '../constants/crossing.ts';
import type {
  CrossingStageId,
  GeoPoint,
  LocationZoneStatus,
  SimulationEventKind,
} from '@/types/mission';

export interface DemoStepDefinition {
  stepIndex: number; // 0..4
  eventKey: SimulationEventKind | 'departure';
  progressRatio: number;
  stageId: CrossingStageId;
  locationZone: LocationZoneStatus;
  depthMeters: number;
  targetPosition: GeoPoint;
}

const DEMO_ROUTE = buildUserRoute(
  TERMINAL_COORDINATES.franceCoquelles,
  TERMINAL_COORDINATES.ukFolkestone
);

export const DEMO_STEPS: DemoStepDefinition[] = [
  {
    stepIndex: 0,
    eventKey: 'departure',
    progressRatio: 0,
    stageId: 'calais_terminal',
    locationZone: 'FRANCE',
    depthMeters: 0,
    targetPosition: TERMINAL_COORDINATES.franceCoquelles,
  },
  {
    stepIndex: 1,
    eventKey: 'turbulence',
    progressRatio: 0.35,
    stageId: 'calais_terminal',
    locationZone: 'APPROACHING_TUNNEL',
    depthMeters: -45,
    targetPosition: interpolatePointAlongRoute(
      DEMO_ROUTE.fullRoute,
      DEMO_ROUTE.totalDistanceKm * 0.35
    ),
  },
  {
    stepIndex: 2,
    eventKey: 'tunnel_entry',
    progressRatio: 0.56,
    stageId: 'tunnel_entry',
    locationZone: 'INSIDE_TUNNEL',
    depthMeters: -75,
    targetPosition: EUROTUNNEL_GEOFENCES.underseaMidpoint.center,
  },
  {
    stepIndex: 3,
    eventKey: 'uk_border',
    progressRatio: 0.85,
    stageId: 'uk_border',
    locationZone: 'UK',
    depthMeters: 0,
    targetPosition: EUROTUNNEL_GEOFENCES.ukTunnelPortal.center,
  },
  {
    stepIndex: 4,
    eventKey: 'return_france',
    progressRatio: 1,
    stageId: 'return_france',
    locationZone: 'FRANCE',
    depthMeters: 0,
    targetPosition: TERMINAL_COORDINATES.franceCoquelles,
  },
];

export const DEMO_ROUTE_DATA = DEMO_ROUTE;
