import {
  ARRIVAL_RADIUS_KM,
  GPS_ACCURACY_MAX_METERS,
  GPS_SIGNAL_TIMEOUT_MS,
  TERMINAL_COORDINATES,
  buildUserRoute,
  evaluateEurotunnelZones,
  haversineDistanceKm,
  inferTravelDirection,
  interpolatePointAlongRoute,
  projectPointOntoRoute,
  routeCrossesEurotunnel,
} from '../constants/crossing.ts';
import type {
  CrossingStageId,
  GeoPoint,
  GpsFix,
  GpsTrackingState,
  JourneyStatus,
  LocationZoneStatus,
  SimulationEventKind,
  TravelDirection,
} from '@/types/mission';

export interface JourneySnapshot {
  journeyStatus: JourneyStatus;
  departure: GeoPoint | null;
  destination: GeoPoint | null;
  fullRoute: GeoPoint[];
  tunnelSegment: GeoPoint[];
  crossesTunnel: boolean;
  travelDirection: TravelDirection;
  currentStageId: CrossingStageId;
  gpsState: GpsTrackingState;
  locationZone: LocationZoneStatus;
  currentPosition: GeoPoint;
  lastKnownGpsFix: GpsFix | null;
  distanceTravelledKm: number;
  remainingDistanceKm: number | null;
  totalDistanceKm: number;
  progressRatio: number;
  depthMeters: number;
  triggeredEvents: SimulationEventKind[];
}

export interface JourneyTransitionResult {
  snapshot: JourneySnapshot;
  stageChanged: boolean;
  previousStageId: CrossingStageId;
  newlyTriggeredEvents: SimulationEventKind[];
}

/**
 * Central JourneyEventManager driven strictly by user-selected departure/destination
 * coordinates, real Expo Location GPS fixes, configured Eurotunnel geofence zones,
 * and movement-based estimation ONLY when GPS drops inside a moving tunnel crossing.
 * Contains no fixed 35-minute countdown or time-based automatic event progression.
 */
export class JourneyEventManager {
  private journeyStatus: JourneyStatus = 'selecting';
  private departure: GeoPoint | null = null;
  private destination: GeoPoint | null = null;
  private fullRoute: GeoPoint[] = [];
  private tunnelSegment: GeoPoint[] = [];
  private crossesTunnel = false;
  private travelDirection: TravelDirection = 'fr_to_uk';

  private currentStageId: CrossingStageId = 'calais_terminal';
  private gpsState: GpsTrackingState = 'GPS_SIGNAL_LOST';
  private locationZone: LocationZoneStatus = 'DEPARTURE_ZONE';
  private currentPosition: GeoPoint = TERMINAL_COORDINATES.franceCoquelles;
  private lastKnownGpsFix: GpsFix | null = null;
  private lastReliableSpeedMps = 0;
  private lastEstimateTickMs: number | null = null;

  private distanceTravelledKm = 0;
  private totalDistanceKm = 0;
  private remainingDistanceKm: number | null = null;
  private progressRatio = 0;
  private depthMeters = 0;

  private triggeredEvents: Set<SimulationEventKind> = new Set();

  getSnapshot(): JourneySnapshot {
    return {
      journeyStatus: this.journeyStatus,
      departure: this.departure,
      destination: this.destination,
      fullRoute: this.fullRoute,
      tunnelSegment: this.tunnelSegment,
      crossesTunnel: this.crossesTunnel,
      travelDirection: this.travelDirection,
      currentStageId: this.currentStageId,
      gpsState: this.gpsState,
      locationZone: this.locationZone,
      currentPosition: this.currentPosition,
      lastKnownGpsFix: this.lastKnownGpsFix,
      distanceTravelledKm: this.distanceTravelledKm,
      remainingDistanceKm: this.remainingDistanceKm,
      totalDistanceKm: this.totalDistanceKm,
      progressRatio: this.progressRatio,
      depthMeters: this.depthMeters,
      triggeredEvents: Array.from(this.triggeredEvents),
    };
  }

  setDeparture(point: GeoPoint): JourneySnapshot {
    this.departure = point;
    if (!this.destination) {
      this.currentPosition = point;
      this.journeyStatus = 'selecting';
    } else {
      this.recomputeRoute();
      this.journeyStatus = 'ready';
    }
    return this.getSnapshot();
  }

  setDestination(point: GeoPoint): JourneySnapshot {
    this.destination = point;
    if (this.departure) {
      this.recomputeRoute();
      this.journeyStatus = 'ready';
    } else {
      this.journeyStatus = 'selecting';
    }
    return this.getSnapshot();
  }

  setUserRoute(departure: GeoPoint, destination: GeoPoint, confirmed = false): JourneySnapshot {
    this.departure = departure;
    this.destination = destination;
    this.recomputeRoute();
    this.journeyStatus = confirmed ? 'active' : 'ready';
    return this.getSnapshot();
  }

  private recomputeRoute(): void {
    if (!this.departure || !this.destination) return;
    const built = buildUserRoute(this.departure, this.destination);
    this.fullRoute = built.fullRoute;
    this.tunnelSegment = built.tunnelSegment;
    this.totalDistanceKm = built.totalDistanceKm;
    this.remainingDistanceKm = built.totalDistanceKm;
    this.distanceTravelledKm = 0;
    this.progressRatio = 0;
    this.crossesTunnel = routeCrossesEurotunnel(this.departure, this.destination);
    this.travelDirection = inferTravelDirection(this.departure, this.destination);
    this.currentPosition = this.lastKnownGpsFix
      ? {
          latitude: this.lastKnownGpsFix.latitude,
          longitude: this.lastKnownGpsFix.longitude,
        }
      : this.departure;
    this.currentStageId = 'calais_terminal';
    this.locationZone = this.crossesTunnel
      ? this.travelDirection === 'fr_to_uk'
        ? 'FRANCE'
        : 'UK'
      : 'DEPARTURE_ZONE';
    this.depthMeters = 0;
    this.triggeredEvents.clear();
  }

  confirmAndStart(): JourneySnapshot {
    if (this.departure && this.destination) {
      if (this.fullRoute.length < 2) {
        this.recomputeRoute();
      }
      this.journeyStatus = 'active';
      this.lastEstimateTickMs = Date.now();
    }
    return this.getSnapshot();
  }

  pauseJourney(): JourneySnapshot {
    if (this.journeyStatus === 'active') {
      this.journeyStatus = 'paused';
    }
    return this.getSnapshot();
  }

  resumeJourney(): JourneySnapshot {
    if (this.journeyStatus === 'paused') {
      this.journeyStatus = 'active';
      this.lastEstimateTickMs = Date.now();
    }
    return this.getSnapshot();
  }

  resetJourney(clearPoints = false): JourneySnapshot {
    this.triggeredEvents.clear();
    this.depthMeters = 0;
    this.distanceTravelledKm = 0;
    this.progressRatio = 0;
    this.lastReliableSpeedMps = 0;
    this.lastEstimateTickMs = null;
    this.currentStageId = 'calais_terminal';

    if (clearPoints) {
      this.departure = null;
      this.destination = null;
      this.fullRoute = [];
      this.tunnelSegment = [];
      this.totalDistanceKm = 0;
      this.remainingDistanceKm = null;
      this.crossesTunnel = false;
      this.journeyStatus = 'selecting';
      this.locationZone = 'DEPARTURE_ZONE';
    } else if (this.departure && this.destination) {
      this.recomputeRoute();
      this.journeyStatus = 'ready';
    }
    return this.getSnapshot();
  }

  /**
   * Processes a real GPS fix from Expo Location.
   * Rejects wildly inaccurate fixes while updating position, distance travelled,
   * remaining distance, and Eurotunnel geographical zone events.
   */
  processGpsFix(fix: GpsFix): JourneyTransitionResult {
    const prevStage = this.currentStageId;
    const newlyTriggered: SimulationEventKind[] = [];

    if (fix.accuracy !== null && fix.accuracy > GPS_ACCURACY_MAX_METERS) {
      return {
        snapshot: this.getSnapshot(),
        stageChanged: false,
        previousStageId: prevStage,
        newlyTriggeredEvents: newlyTriggered,
      };
    }

    // Compute reliable speed from GPS speed or consecutive fixes
    if (fix.speedMps !== null && fix.speedMps >= 0) {
      this.lastReliableSpeedMps = fix.speedMps;
    } else if (this.lastKnownGpsFix && fix.timestamp > this.lastKnownGpsFix.timestamp) {
      const distMeters = haversineDistanceKm(this.lastKnownGpsFix, fix) * 1000;
      const dtSec = (fix.timestamp - this.lastKnownGpsFix.timestamp) / 1000;
      if (dtSec > 0.2) {
        this.lastReliableSpeedMps = distMeters / dtSec;
      }
    }

    this.lastKnownGpsFix = fix;
    this.gpsState = 'GPS_ACTIVE';
    this.currentPosition = { latitude: fix.latitude, longitude: fix.longitude };
    this.lastEstimateTickMs = fix.timestamp;

    if (this.fullRoute.length >= 2 && this.destination) {
      const proj = projectPointOntoRoute(this.currentPosition, this.fullRoute);
      this.distanceTravelledKm = proj.distanceTravelledKm;
      this.remainingDistanceKm = proj.remainingDistanceKm;
      this.totalDistanceKm = proj.totalDistanceKm;
      this.progressRatio = proj.progressRatio;
    }

    if (this.journeyStatus === 'active') {
      const hasEnteredTunnel =
        this.triggeredEvents.has('tunnel_entry') ||
        this.currentStageId === 'tunnel_entry' ||
        this.currentStageId === 'midpoint';

      const zones = evaluateEurotunnelZones(
        this.currentPosition,
        this.travelDirection,
        hasEnteredTunnel,
        this.crossesTunnel
      );

      this.locationZone = zones.locationZone;
      this.depthMeters = zones.depthMeters;

      // Event 3: British Border Control (at terminal before boarding, NOT inside tunnel)
      if (zones.inUkBorderZone && !this.triggeredEvents.has('uk_border')) {
        this.triggeredEvents.add('uk_border');
        this.currentStageId = 'uk_border';
        newlyTriggered.push('uk_border');
      }

      // Event 2: Tunnel Entrance (ONLY inside configured Eurotunnel zone)
      if (zones.inTunnelPortalZone && !this.triggeredEvents.has('tunnel_entry')) {
        this.triggeredEvents.add('tunnel_entry');
        this.currentStageId = 'tunnel_entry';
        newlyTriggered.push('tunnel_entry');
      }

      if (zones.inUnderseaMidpointZone && this.currentStageId !== 'midpoint') {
        this.currentStageId = 'midpoint';
      }

      // Tunnel exit -> restore light mode
      if (zones.inExitPortalZone && !this.triggeredEvents.has('folkestone_exit')) {
        this.triggeredEvents.add('folkestone_exit');
        this.currentStageId = 'folkestone_exit';
        newlyTriggered.push('folkestone_exit');
      }

      // Event 4: Return to France (configured French arrival zone during UK -> France)
      if (zones.inFrenchArrivalZone && !this.triggeredEvents.has('return_france')) {
        this.triggeredEvents.add('return_france');
        this.currentStageId = 'return_france';
        newlyTriggered.push('return_france');
      }

      // Arrival at user-selected destination
      if (
        this.destination &&
        haversineDistanceKm(this.currentPosition, this.destination) <= ARRIVAL_RADIUS_KM
      ) {
        this.journeyStatus = 'completed';
        this.locationZone = 'ARRIVED';
        this.remainingDistanceKm = 0;
        this.progressRatio = 1;
        this.depthMeters = 0;

        if (
          this.crossesTunnel &&
          this.travelDirection === 'uk_to_fr' &&
          !this.triggeredEvents.has('return_france')
        ) {
          this.triggeredEvents.add('return_france');
          this.currentStageId = 'return_france';
          newlyTriggered.push('return_france');
        }
      }
    }

    return {
      snapshot: this.getSnapshot(),
      stageChanged: this.currentStageId !== prevStage,
      previousStageId: prevStage,
      newlyTriggeredEvents: newlyTriggered,
    };
  }

  /**
   * Monitors GPS signal freshness. If GPS disappears, switches to GPS_SIGNAL_LOST,
   * preserving `lastKnownGpsFix`. Uses ESTIMATED_POSITION along the tunnel route ONLY
   * when crossing the Eurotunnel with a valid prior movement speed.
   */
  evaluateSignalHealth(nowMs = Date.now()): JourneyTransitionResult {
    const prevStage = this.currentStageId;
    const newlyTriggered: SimulationEventKind[] = [];

    if (!this.lastKnownGpsFix || nowMs - this.lastKnownGpsFix.timestamp <= GPS_SIGNAL_TIMEOUT_MS) {
      return {
        snapshot: this.getSnapshot(),
        stageChanged: false,
        previousStageId: prevStage,
        newlyTriggeredEvents: newlyTriggered,
      };
    }

    const canEstimateTunnelProgress =
      this.journeyStatus === 'active' &&
      this.crossesTunnel &&
      this.fullRoute.length >= 2 &&
      (this.triggeredEvents.has('tunnel_entry') || this.locationZone === 'INSIDE_TUNNEL') &&
      this.lastReliableSpeedMps > 0.8;

    if (!canEstimateTunnelProgress) {
      this.gpsState = 'GPS_SIGNAL_LOST';
      return {
        snapshot: this.getSnapshot(),
        stageChanged: false,
        previousStageId: prevStage,
        newlyTriggeredEvents: newlyTriggered,
      };
    }

    // Dead-reckoning estimation inside the tunnel based on last reliable GPS speed
    const prevTick = this.lastEstimateTickMs ?? nowMs;
    const dtSec = Math.max(0, Math.min(5, (nowMs - prevTick) / 1000));
    this.lastEstimateTickMs = nowMs;

    const deltaKm = (this.lastReliableSpeedMps * dtSec) / 1000;
    // Cap estimated movement before final arrival so we never fake destination arrival without GPS
    const maxEstimatedKm = Math.max(this.distanceTravelledKm, this.totalDistanceKm - 1.5);
    const nextDistKm = Math.min(maxEstimatedKm, this.distanceTravelledKm + deltaKm);

    this.gpsState = 'ESTIMATED_POSITION';
    this.distanceTravelledKm = Number(nextDistKm.toFixed(2));
    this.remainingDistanceKm = Number(Math.max(0, this.totalDistanceKm - nextDistKm).toFixed(2));
    this.progressRatio =
      this.totalDistanceKm > 0
        ? Math.max(0, Math.min(1, nextDistKm / this.totalDistanceKm))
        : 0;
    this.currentPosition = interpolatePointAlongRoute(this.fullRoute, nextDistKm);
    this.locationZone = 'INSIDE_TUNNEL';
    this.depthMeters = -75;

    return {
      snapshot: this.getSnapshot(),
      stageChanged: this.currentStageId !== prevStage,
      previousStageId: prevStage,
      newlyTriggeredEvents: newlyTriggered,
    };
  }

  /**
   * Handles a trusted external/configurable event signal (such as underwater turbulence,
   * which GPS cannot measure directly) with duplicate prevention.
   */
  dispatchTrustedEventSignal(event: SimulationEventKind): JourneyTransitionResult {
    const prevStage = this.currentStageId;
    const newlyTriggered: SimulationEventKind[] = [];

    if (!this.triggeredEvents.has(event)) {
      this.triggeredEvents.add(event);
      newlyTriggered.push(event);
      if (event === 'uk_border') this.currentStageId = 'uk_border';
      if (event === 'tunnel_entry') {
        this.currentStageId = 'tunnel_entry';
        this.locationZone = 'INSIDE_TUNNEL';
        this.depthMeters = -50;
      }
      if (event === 'turbulence') {
        this.depthMeters = -75;
      }
      if (event === 'folkestone_exit') {
        this.currentStageId = 'folkestone_exit';
        this.depthMeters = 0;
      }
      if (event === 'return_france') {
        this.currentStageId = 'return_france';
        this.locationZone = 'FRANCE';
        this.depthMeters = 0;
      }
    }

    return {
      snapshot: this.getSnapshot(),
      stageChanged: this.currentStageId !== prevStage,
      previousStageId: prevStage,
      newlyTriggeredEvents: newlyTriggered,
    };
  }

  /**
   * Jury / Developer testing helper: fires an event for visual testing even if previously triggered.
   */
  triggerManualTestEvent(event: SimulationEventKind): JourneyTransitionResult {
    const prevStage = this.currentStageId;
    this.triggeredEvents.add(event);

    if (event === 'uk_border') this.currentStageId = 'uk_border';
    if (event === 'tunnel_entry') {
      this.currentStageId = 'tunnel_entry';
      this.locationZone = 'INSIDE_TUNNEL';
      this.depthMeters = -50;
    }
    if (event === 'turbulence') {
      this.depthMeters = -75;
    }
    if (event === 'folkestone_exit') {
      this.currentStageId = 'folkestone_exit';
      this.depthMeters = 0;
    }
    if (event === 'return_france') {
      this.currentStageId = 'return_france';
      this.locationZone = 'FRANCE';
      this.depthMeters = 0;
    }

    return {
      snapshot: this.getSnapshot(),
      stageChanged: this.currentStageId !== prevStage,
      previousStageId: prevStage,
      newlyTriggeredEvents: [event],
    };
  }
}
