import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CROSSING_STAGES,
  EUROTUNNEL_GEOFENCES,
  GPS_SIGNAL_TIMEOUT_MS,
  TERMINAL_COORDINATES,
  TURBULENCE_DURATION_MS,
  buildUserRoute,
  getStageById,
  haversineDistanceKm,
  inferTravelDirection,
  projectPointOntoRoute,
  routeCrossesEurotunnel,
} from '../src/constants/crossing.ts';
import { SEED_ACTIVITIES, SEED_FACTS, SEED_QUESTIONS } from '../src/db/seedData.ts';
import { translations } from '../src/i18n/translations.ts';
import { DEMO_STEPS } from '../src/services/demoSimulation.ts';
import { JourneyEventManager } from '../src/services/journeyManager.ts';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

test('crossing stages enforce automatic language and dark mode rules', () => {
  assert.equal(getStageById('calais_terminal').autoLanguage, 'fr');
  assert.equal(getStageById('uk_border').autoLanguage, 'en');
  assert.equal(getStageById('tunnel_entry').autoDarkMode, true);
  assert.equal(getStageById('midpoint').autoDarkMode, true);
  assert.equal(getStageById('folkestone_exit').autoDarkMode, false);
  assert.equal(getStageById('return_france').autoLanguage, 'fr');
  assert.equal(CROSSING_STAGES.length, 6);
  assert.ok(TURBULENCE_DURATION_MS >= 3000 && TURBULENCE_DURATION_MS <= 5000);
});

test('user-defined route geometry computes distance, tunnel segment, and direction', () => {
  const frToUk = buildUserRoute(
    TERMINAL_COORDINATES.franceCoquelles,
    TERMINAL_COORDINATES.ukFolkestone
  );
  assert.equal(routeCrossesEurotunnel(TERMINAL_COORDINATES.franceCoquelles, TERMINAL_COORDINATES.ukFolkestone), true);
  assert.equal(inferTravelDirection(TERMINAL_COORDINATES.franceCoquelles, TERMINAL_COORDINATES.ukFolkestone), 'fr_to_uk');
  assert.ok(frToUk.totalDistanceKm > 45 && frToUk.totalDistanceKm < 65);
  assert.ok(frToUk.tunnelSegment.length === 5);

  const ukToFr = buildUserRoute(
    TERMINAL_COORDINATES.ukFolkestone,
    TERMINAL_COORDINATES.franceCoquelles
  );
  assert.equal(inferTravelDirection(TERMINAL_COORDINATES.ukFolkestone, TERMINAL_COORDINATES.franceCoquelles), 'uk_to_fr');
  assert.ok(ukToFr.tunnelSegment.length === 5);

  // Midpoint projection computes ~50% progress
  const midProj = projectPointOntoRoute(
    EUROTUNNEL_GEOFENCES.underseaMidpoint.center,
    frToUk.fullRoute
  );
  assert.ok(midProj.progressRatio > 0.35 && midProj.progressRatio < 0.65);
  assert.ok(midProj.distanceTravelledKm > 15 && midProj.remainingDistanceKm > 15);
});

test('non-Eurotunnel routes do not falsely trigger Channel Tunnel or border events', () => {
  const manager = new JourneyEventManager();
  const paris = { latitude: 48.8566, longitude: 2.3522, label: 'Paris' };
  const lyon = { latitude: 45.764, longitude: 4.8357, label: 'Lyon' };

  const snap = manager.setUserRoute(paris, lyon, true);
  assert.equal(snap.crossesTunnel, false);
  assert.equal(snap.tunnelSegment.length, 0);

  // Even inside an ordinary road tunnel along Paris-Lyon, Eurotunnel events must not trigger
  const midRes = manager.processGpsFix({
    latitude: 47.3,
    longitude: 3.6,
    accuracy: 10,
    speedMps: 30,
    timestamp: 1000,
  });
  assert.equal(midRes.snapshot.gpsState, 'GPS_ACTIVE');
  assert.equal(midRes.newlyTriggeredEvents.length, 0);
  assert.ok(midRes.snapshot.distanceTravelledKm > 100);
});

test('France to UK GPS tracking fires UK Border, Tunnel Entry, Exit, and Arrival without duplicates', () => {
  const manager = new JourneyEventManager();
  manager.setUserRoute(
    TERMINAL_COORDINATES.franceCoquelles,
    TERMINAL_COORDINATES.ukFolkestone,
    true
  );

  // 1. British border control zone before boarding (FR -> EN)
  const borderRes = manager.processGpsFix({
    ...EUROTUNNEL_GEOFENCES.ukBorderControlAtCalais.center,
    accuracy: 8,
    speedMps: 10,
    timestamp: 1000,
  });
  assert.equal(borderRes.snapshot.gpsState, 'GPS_ACTIVE');
  assert.deepEqual(borderRes.newlyTriggeredEvents, ['uk_border']);

  // Duplicate GPS reading at border must NOT re-trigger
  const borderDup = manager.processGpsFix({
    ...EUROTUNNEL_GEOFENCES.ukBorderControlAtCalais.center,
    accuracy: 8,
    speedMps: 10,
    timestamp: 2000,
  });
  assert.equal(borderDup.newlyTriggeredEvents.length, 0);

  // 2. Tunnel portal zone -> Dark mode
  const portalRes = manager.processGpsFix({
    ...EUROTUNNEL_GEOFENCES.frenchTunnelPortal.center,
    accuracy: 10,
    speedMps: 35,
    timestamp: 5000,
  });
  assert.deepEqual(portalRes.newlyTriggeredEvents, ['tunnel_entry']);
  assert.equal(portalRes.snapshot.locationZone, 'INSIDE_TUNNEL');

  // 3. Trusted underwater turbulence signal -> wave animation (deduplicated)
  const wave1 = manager.dispatchTrustedEventSignal('turbulence');
  const wave2 = manager.dispatchTrustedEventSignal('turbulence');
  assert.deepEqual(wave1.newlyTriggeredEvents, ['turbulence']);
  assert.equal(wave2.newlyTriggeredEvents.length, 0);

  // 4. Signal lost inside tunnel -> ESTIMATED_POSITION preserving lastKnownGpsFix
  const estRes = manager.evaluateSignalHealth(5000 + GPS_SIGNAL_TIMEOUT_MS + 2000);
  assert.equal(estRes.snapshot.gpsState, 'ESTIMATED_POSITION');
  assert.ok(estRes.snapshot.lastKnownGpsFix !== null);
  assert.ok(estRes.snapshot.distanceTravelledKm > portalRes.snapshot.distanceTravelledKm);

  // 5. GPS returns at Folkestone exit -> GPS_ACTIVE + Light mode
  const exitRes = manager.processGpsFix({
    ...EUROTUNNEL_GEOFENCES.ukTunnelPortal.center,
    accuracy: 9,
    speedMps: 20,
    timestamp: 30_000,
  });
  assert.equal(exitRes.snapshot.gpsState, 'GPS_ACTIVE');
  assert.deepEqual(exitRes.newlyTriggeredEvents, ['folkestone_exit']);

  // 6. Arrival at Folkestone destination
  const arrivalRes = manager.processGpsFix({
    ...TERMINAL_COORDINATES.ukFolkestone,
    accuracy: 6,
    speedMps: 5,
    timestamp: 35_000,
  });
  assert.equal(arrivalRes.snapshot.journeyStatus, 'completed');
  assert.equal(arrivalRes.snapshot.locationZone, 'ARRIVED');
  assert.equal(arrivalRes.snapshot.remainingDistanceKm, 0);
});

test('Reverse UK to France journey triggers Tunnel Entry and Return to France (EN -> FR)', () => {
  const manager = new JourneyEventManager();
  manager.setUserRoute(
    TERMINAL_COORDINATES.ukFolkestone,
    TERMINAL_COORDINATES.franceCoquelles,
    true
  );

  // Entering UK portal
  const portalRes = manager.processGpsFix({
    ...EUROTUNNEL_GEOFENCES.ukTunnelPortal.center,
    accuracy: 8,
    speedMps: 32,
    timestamp: 1000,
  });
  assert.deepEqual(portalRes.newlyTriggeredEvents, ['tunnel_entry']);

  // Arriving in France (Coquelles)
  const frArrival = manager.processGpsFix({
    ...TERMINAL_COORDINATES.franceCoquelles,
    accuracy: 6,
    speedMps: 8,
    timestamp: 20_000,
  });
  assert.equal(frArrival.snapshot.journeyStatus, 'completed');
  assert.ok(frArrival.newlyTriggeredEvents.includes('return_france'));
  assert.ok(
    haversineDistanceKm(frArrival.snapshot.currentPosition, TERMINAL_COORDINATES.franceCoquelles) < 0.1
  );
});

test('offline seed data is complete and bilingual', () => {
  assert.ok(SEED_QUESTIONS.length >= 16);
  const categories = new Set(SEED_QUESTIONS.map((q) => q.category));
  assert.deepEqual(
    ['absurd', 'what_if', 'travel_humor', 'random'].every((c) => categories.has(c as never)),
    true
  );
  for (const q of SEED_QUESTIONS) {
    assert.ok(q.questionFr.length > 0 && q.questionEn.length > 0);
    assert.equal(q.optionsFr.length, q.optionsEn.length);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < q.optionsFr.length);
  }

  assert.ok(SEED_ACTIVITIES.length >= 10);
  for (const a of SEED_ACTIVITIES) {
    assert.ok(a.titleFr.length > 0 && a.titleEn.length > 0);
    assert.ok(a.clueFr.length > 0 && a.clueEn.length > 0);
    assert.ok(a.durationSec > 0);
  }

  assert.ok(SEED_FACTS.length >= 6);
});

test('French and English translation dictionaries have identical keys', () => {
  const frKeys = collectKeys(translations.fr as unknown as Record<string, unknown>);
  const enKeys = collectKeys(translations.en as unknown as Record<string, unknown>);
  assert.deepEqual(frKeys, enKeys);
});

test('Live Demo Simulator defines all 4 sequential events cleanly', () => {
  assert.equal(DEMO_STEPS.length, 5);
  assert.deepEqual(
    DEMO_STEPS.map((s) => s.eventKey),
    ['departure', 'turbulence', 'tunnel_entry', 'uk_border', 'return_france']
  );
  assert.equal(DEMO_STEPS[0].progressRatio, 0);
  assert.equal(DEMO_STEPS[4].progressRatio, 1);
});
