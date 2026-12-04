import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import { CREATE_TABLES_SQL, OFFLINE_PACK_VERSION } from './schema';
import { SEED_ACTIVITIES, SEED_FACTS, SEED_QUESTIONS } from './seedData';
import type {
  FamilyActivity,
  GameScoreRecord,
  GameType,
  OfflinePackStatus,
  QuizCategory,
  QuizQuestion,
  SyncQueueItem,
  TunnelFact,
} from '@/types/mission';

const DB_NAME = 'getlink_mission.db';

let dbPromise: Promise<SQLite.SQLiteDatabase | null> | null = null;
let useMemoryFallback = false;

// Lightweight fallback store ONLY used if Web WASM SQLite lacks SharedArrayBuffer headers
const memoryStore: {
  questions: QuizQuestion[];
  activities: FamilyActivity[];
  facts: TunnelFact[];
  scores: GameScoreRecord[];
  activityProgress: Map<string, { completed: boolean; completedAt: string | null; synced: boolean }>;
  syncQueue: SyncQueueItem[];
} = {
  questions: [],
  activities: [],
  facts: [],
  scores: [],
  activityProgress: new Map(),
  syncQueue: [],
};

async function getDb(): Promise<SQLite.SQLiteDatabase | null> {
  if (useMemoryFallback) {
    return null;
  }
  if (!dbPromise) {
    dbPromise = (async () => {
      try {
        const db = await SQLite.openDatabaseAsync(DB_NAME);
        await db.execAsync(CREATE_TABLES_SQL);
        // Ensure duration_sec column exists when upgrading from schema v1
        try {
          await db.execAsync(
            'ALTER TABLE family_activities ADD COLUMN duration_sec INTEGER NOT NULL DEFAULT 45;'
          );
        } catch {
          // Column already exists
        }
        return db;
      } catch (err) {
        if (Platform.OS === 'web') {
          console.warn('Web SQLite unavailable, using local memory store fallback:', err);
          useMemoryFallback = true;
          return null;
        }
        throw err;
      }
    })();
  }
  return dbPromise;
}

export async function initializeAndSeedDatabase(): Promise<OfflinePackStatus> {
  const db = await getDb();
  const now = new Date().toISOString();

  if (!db) {
    memoryStore.questions = [...SEED_QUESTIONS];
    memoryStore.activities = [...SEED_ACTIVITIES];
    memoryStore.facts = [...SEED_FACTS];
    return {
      offlineReady: true,
      packVersion: OFFLINE_PACK_VERSION,
      preloadedAt: now,
      totalQuestions: memoryStore.questions.length,
      totalActivities: memoryStore.activities.length,
      totalFacts: memoryStore.facts.length,
    };
  }

  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM questions; DELETE FROM family_activities;');

    for (const q of SEED_QUESTIONS) {
      await db.runAsync(
        `INSERT OR REPLACE INTO questions
          (id, category, difficulty, question_fr, question_en, options_fr, options_en, correct_index, explanation_fr, explanation_en, points)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          q.id,
          q.category,
          q.difficulty,
          q.questionFr,
          q.questionEn,
          JSON.stringify(q.optionsFr),
          JSON.stringify(q.optionsEn),
          q.correctIndex,
          q.explanationFr,
          q.explanationEn,
          q.points,
        ]
      );
    }

    for (const a of SEED_ACTIVITIES) {
      await db.runAsync(
        `INSERT OR REPLACE INTO family_activities
          (id, type, title_fr, title_en, description_fr, description_en, clue_fr, clue_en, duration_sec, points, min_age)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          a.id,
          a.type,
          a.titleFr,
          a.titleEn,
          a.descriptionFr,
          a.descriptionEn,
          a.clueFr,
          a.clueEn,
          a.durationSec,
          a.points,
          a.minAge,
        ]
      );
    }

    for (const f of SEED_FACTS) {
      await db.runAsync(
        `INSERT OR REPLACE INTO tunnel_facts
          (id, km_marker, depth_m, title_fr, title_en, body_fr, body_en, icon)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [f.id, f.kmMarker, f.depthMeters, f.titleFr, f.titleEn, f.bodyFr, f.bodyEn, f.icon]
      );
    }
  });

  const qCount = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM questions');
  const aCount = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM family_activities');
  const fCount = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM tunnel_facts');

  return {
    offlineReady: true,
    packVersion: OFFLINE_PACK_VERSION,
    preloadedAt: now,
    totalQuestions: qCount?.count ?? SEED_QUESTIONS.length,
    totalActivities: aCount?.count ?? SEED_ACTIVITIES.length,
    totalFacts: fCount?.count ?? SEED_FACTS.length,
  };
}

export async function getQuizQuestions(category?: QuizCategory | 'all'): Promise<QuizQuestion[]> {
  const db = await getDb();
  if (!db) {
    const list =
      category && category !== 'all'
        ? memoryStore.questions.filter((q) => q.category === category)
        : memoryStore.questions;
    return [...list];
  }

  interface QuestionRow {
    id: string;
    category: QuizCategory;
    difficulty: 'easy' | 'medium';
    question_fr: string;
    question_en: string;
    options_fr: string;
    options_en: string;
    correct_index: number;
    explanation_fr: string;
    explanation_en: string;
    points: number;
  }

  const rows =
    category && category !== 'all'
      ? await db.getAllAsync<QuestionRow>('SELECT * FROM questions WHERE category = ?', [category])
      : await db.getAllAsync<QuestionRow>('SELECT * FROM questions');

  return rows.map((row) => ({
    id: row.id,
    category: row.category,
    difficulty: row.difficulty,
    questionFr: row.question_fr,
    questionEn: row.question_en,
    optionsFr: JSON.parse(row.options_fr) as string[],
    optionsEn: JSON.parse(row.options_en) as string[],
    correctIndex: row.correct_index,
    explanationFr: row.explanation_fr,
    explanationEn: row.explanation_en,
    points: row.points,
  }));
}

export async function getFamilyActivitiesWithProgress(): Promise<FamilyActivity[]> {
  const db = await getDb();
  if (!db) {
    return memoryStore.activities.map((a) => {
      const prog = memoryStore.activityProgress.get(a.id);
      return {
        ...a,
        completed: prog?.completed ?? false,
        completedAt: prog?.completedAt ?? null,
        synced: prog?.synced ?? false,
      };
    });
  }

  interface ActivityRow {
    id: string;
    type: FamilyActivity['type'];
    title_fr: string;
    title_en: string;
    description_fr: string;
    description_en: string;
    clue_fr: string;
    clue_en: string;
    duration_sec: number;
    points: number;
    min_age: number;
    completed: number | null;
    completed_at: string | null;
    synced: number | null;
  }

  const rows = await db.getAllAsync<ActivityRow>(
    `SELECT fa.*, ap.completed, ap.completed_at, ap.synced
     FROM family_activities fa
     LEFT JOIN activity_progress ap ON fa.id = ap.activity_id
     ORDER BY fa.id ASC`
  );

  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    titleFr: r.title_fr,
    titleEn: r.title_en,
    descriptionFr: r.description_fr,
    descriptionEn: r.description_en,
    clueFr: r.clue_fr,
    clueEn: r.clue_en,
    durationSec: r.duration_sec ?? 45,
    points: r.points,
    minAge: r.min_age,
    completed: r.completed === 1,
    completedAt: r.completed_at ?? null,
    synced: r.synced === 1,
  }));
}

export async function toggleFamilyActivity(
  activityId: string,
  completed: boolean
): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  const queueId = `act_${activityId}_${Date.now()}`;

  if (!db) {
    memoryStore.activityProgress.set(activityId, {
      completed,
      completedAt: completed ? now : null,
      synced: false,
    });
    if (completed) {
      memoryStore.syncQueue.push({
        id: queueId,
        entityType: 'activity_progress',
        entityId: activityId,
        payload: JSON.stringify({ activityId, completed, completedAt: now }),
        createdAt: now,
        status: 'pending',
        syncedAt: null,
      });
    }
    return;
  }

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT OR REPLACE INTO activity_progress (activity_id, completed, completed_at, synced)
       VALUES (?, ?, ?, 0)`,
      [activityId, completed ? 1 : 0, completed ? now : null]
    );
    if (completed) {
      await db.runAsync(
        `INSERT INTO sync_queue (id, entity_type, entity_id, payload, created_at, status)
         VALUES (?, 'activity_progress', ?, ?, ?, 'pending')`,
        [queueId, activityId, JSON.stringify({ activityId, completed, completedAt: now }), now]
      );
    }
  });
}

export async function getTunnelFacts(): Promise<TunnelFact[]> {
  const db = await getDb();
  if (!db) {
    return [...memoryStore.facts];
  }

  interface FactRow {
    id: string;
    km_marker: number;
    depth_m: number;
    title_fr: string;
    title_en: string;
    body_fr: string;
    body_en: string;
    icon: string;
  }

  const rows = await db.getAllAsync<FactRow>(
    'SELECT * FROM tunnel_facts ORDER BY km_marker ASC'
  );
  return rows.map((r) => ({
    id: r.id,
    kmMarker: r.km_marker,
    depthMeters: r.depth_m,
    titleFr: r.title_fr,
    titleEn: r.title_en,
    bodyFr: r.body_fr,
    bodyEn: r.body_en,
    icon: r.icon,
  }));
}

export async function recordGameScore(params: {
  gameType: GameType;
  playerName: string;
  score: number;
  maxScore: number;
  durationSec: number;
  metadata?: Record<string, unknown>;
}): Promise<GameScoreRecord> {
  const db = await getDb();
  const id = `score_${params.gameType}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  const metadataObj = params.metadata ?? {};
  const metadataJson = JSON.stringify(metadataObj);

  const record: GameScoreRecord = {
    id,
    gameType: params.gameType,
    playerName: params.playerName,
    score: params.score,
    maxScore: params.maxScore,
    durationSec: params.durationSec,
    metadata: metadataObj,
    playedAt: now,
    synced: false,
  };

  if (!db) {
    memoryStore.scores.unshift(record);
    memoryStore.syncQueue.push({
      id: `sync_${id}`,
      entityType: 'game_score',
      entityId: id,
      payload: JSON.stringify(record),
      createdAt: now,
      status: 'pending',
      syncedAt: null,
    });
    return record;
  }

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO game_scores (id, game_type, player_name, score, max_score, duration_sec, metadata, played_at, synced)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        id,
        params.gameType,
        params.playerName,
        params.score,
        params.maxScore,
        params.durationSec,
        metadataJson,
        now,
      ]
    );
    await db.runAsync(
      `INSERT INTO sync_queue (id, entity_type, entity_id, payload, created_at, status)
       VALUES (?, 'game_score', ?, ?, ?, 'pending')`,
      [`sync_${id}`, id, JSON.stringify(record), now]
    );
  });

  return record;
}

export async function getGameScores(limit = 30): Promise<GameScoreRecord[]> {
  const db = await getDb();
  if (!db) {
    return memoryStore.scores.slice(0, limit);
  }

  interface ScoreRow {
    id: string;
    game_type: GameType;
    player_name: string;
    score: number;
    max_score: number;
    duration_sec: number;
    metadata: string;
    played_at: string;
    synced: number;
  }

  const rows = await db.getAllAsync<ScoreRow>(
    'SELECT * FROM game_scores ORDER BY played_at DESC LIMIT ?',
    [limit]
  );

  return rows.map((r) => {
    let parsedMeta: Record<string, unknown> = {};
    try {
      parsedMeta = JSON.parse(r.metadata);
    } catch {
      parsedMeta = {};
    }
    return {
      id: r.id,
      gameType: r.game_type,
      playerName: r.player_name,
      score: r.score,
      maxScore: r.max_score,
      durationSec: r.duration_sec,
      metadata: parsedMeta,
      playedAt: r.played_at,
      synced: r.synced === 1,
    };
  });
}

export async function getPendingSyncItems(): Promise<SyncQueueItem[]> {
  const db = await getDb();
  if (!db) {
    return memoryStore.syncQueue.filter((item) => item.status === 'pending');
  }

  interface QueueRow {
    id: string;
    entity_type: SyncQueueItem['entityType'];
    entity_id: string;
    payload: string;
    created_at: string;
    status: SyncQueueItem['status'];
    synced_at: string | null;
  }

  const rows = await db.getAllAsync<QueueRow>(
    "SELECT * FROM sync_queue WHERE status = 'pending' ORDER BY created_at ASC"
  );

  return rows.map((r) => ({
    id: r.id,
    entityType: r.entity_type,
    entityId: r.entity_id,
    payload: r.payload,
    createdAt: r.created_at,
    status: r.status,
    syncedAt: r.synced_at,
  }));
}

export async function markPendingItemsSynced(): Promise<number> {
  const db = await getDb();
  const now = new Date().toISOString();

  if (!db) {
    let count = 0;
    for (const item of memoryStore.syncQueue) {
      if (item.status === 'pending') {
        item.status = 'synced';
        item.syncedAt = now;
        count += 1;
      }
    }
    for (const score of memoryStore.scores) {
      score.synced = true;
    }
    for (const [, prog] of memoryStore.activityProgress) {
      prog.synced = true;
    }
    return count;
  }

  const pendingRow = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) as count FROM sync_queue WHERE status = 'pending'"
  );
  const count = pendingRow?.count ?? 0;

  if (count === 0) {
    return 0;
  }

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "UPDATE sync_queue SET status = 'synced', synced_at = ? WHERE status = 'pending'",
      [now]
    );
    await db.runAsync('UPDATE game_scores SET synced = 1 WHERE synced = 0');
    await db.runAsync('UPDATE activity_progress SET synced = 1 WHERE synced = 0');
  });

  return count;
}
