// Core database layer — dual SQLite: content.db (read-only) + user.db (read-write WAL)
import * as SQLite from 'expo-sqlite';
import * as FileSystem from 'expo-file-system';

let contentDb: SQLite.SQLiteDatabase | null = null;
let userDb: SQLite.SQLiteDatabase | null = null;

export async function openDatabases() {
  // user.db — read-write, WAL mode
  userDb = await SQLite.openDatabaseAsync('user.db');
  await userDb.execAsync(`PRAGMA journal_mode=WAL;`);
  await initUserSchema();

  // content.db — bundled or downloaded
  contentDb = await SQLite.openDatabaseAsync('content.db');
}

export function getContentDb(): SQLite.SQLiteDatabase {
  if (!contentDb) throw new Error('Content DB not initialized');
  return contentDb;
}

export function getUserDb(): SQLite.SQLiteDatabase {
  if (!userDb) throw new Error('User DB not initialized');
  return userDb;
}

async function initUserSchema() {
  if (!userDb) return;
  await userDb.execAsync(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      local_id TEXT UNIQUE NOT NULL,
      language TEXT DEFAULT 'en',
      class_level INTEGER,
      birth_year INTEGER,
      state TEXT,
      district TEXT,
      avatar TEXT,
      nickname TEXT,
      pin_hash TEXT,
      consent_state TEXT DEFAULT 'guest',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS profile_signals (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL,
      interests TEXT DEFAULT '[]',
      skills_claimed TEXT DEFAULT '[]',
      goals TEXT DEFAULT '[]',
      constraints TEXT DEFAULT '{}',
      three_signals TEXT DEFAULT '{}',
      aspiration_text TEXT,
      updated_by TEXT DEFAULT 'guided',
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attempts (
      op_id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      concept_id TEXT,
      option_id TEXT NOT NULL,
      is_correct INTEGER NOT NULL,
      time_taken_ms INTEGER,
      hint_used INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      content_version TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_attempts_profile_concept ON attempts(profile_id, concept_id);

    CREATE TABLE IF NOT EXISTS mastery (
      profile_id TEXT NOT NULL,
      concept_id TEXT NOT NULL,
      score REAL DEFAULT 0,
      consecutive_correct INTEGER DEFAULT 0,
      is_mastered INTEGER DEFAULT 0,
      last_updated TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (profile_id, concept_id)
    );

    CREATE TABLE IF NOT EXISTS tryit_signals (
      id TEXT PRIMARY KEY,
      op_id TEXT UNIQUE NOT NULL,
      profile_id TEXT NOT NULL,
      activity_id TEXT NOT NULL,
      career_family TEXT NOT NULL,
      reaction TEXT NOT NULL,
      performance_band TEXT DEFAULT 'MEDIUM',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS checklist_items (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL,
      opportunity_id TEXT NOT NULL,
      item_key TEXT NOT NULL,
      is_done INTEGER DEFAULT 0,
      application_status TEXT,
      applied_at TEXT,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS outbox (
      op_id TEXT PRIMARY KEY,
      device_id TEXT NOT NULL,
      profile_id TEXT NOT NULL,
      op_type TEXT NOT NULL,
      payload TEXT NOT NULL,
      local_seq INTEGER NOT NULL,
      acked INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS consent_records (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL,
      scope TEXT DEFAULT '[]',
      method TEXT,
      verified_at TEXT,
      withdrawn_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reminders (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL,
      type TEXT NOT NULL,
      target_id TEXT,
      scheduled_at TEXT NOT NULL,
      is_done INTEGER DEFAULT 0
    );
  `);
}

// ─── Profile Operations ───────────────────────────────────────────────────────

export async function getActiveProfile(profileId: string) {
  const db = getUserDb();
  return db.getFirstAsync<any>('SELECT * FROM profiles WHERE local_id = ?', [profileId]);
}

export async function upsertProfile(profile: Record<string, any>) {
  const db = getUserDb();
  await db.runAsync(
    `INSERT INTO profiles (id, local_id, language, class_level, birth_year, state, district, avatar, nickname)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(local_id) DO UPDATE SET
       language=excluded.language, class_level=excluded.class_level,
       avatar=excluded.avatar, nickname=excluded.nickname`,
    [profile.id, profile.local_id, profile.language, profile.class_level,
     profile.birth_year, profile.state, profile.district, profile.avatar, profile.nickname]
  );
}

export async function getAllProfiles() {
  const db = getUserDb();
  return db.getAllAsync<any>('SELECT * FROM profiles ORDER BY created_at DESC');
}

// ─── Mastery Operations ───────────────────────────────────────────────────────

export async function getConceptMastery(profileId: string, conceptId: string) {
  const db = getUserDb();
  return db.getFirstAsync<any>(
    'SELECT * FROM mastery WHERE profile_id = ? AND concept_id = ?',
    [profileId, conceptId]
  );
}

export async function updateMastery(profileId: string, conceptId: string, score: number, isCorrect: boolean) {
  const db = getUserDb();
  await db.runAsync(
    `INSERT INTO mastery (profile_id, concept_id, score, consecutive_correct, is_mastered)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(profile_id, concept_id) DO UPDATE SET
       score=excluded.score,
       consecutive_correct = CASE WHEN ? = 1 THEN consecutive_correct + 1 ELSE 0 END,
       is_mastered = CASE WHEN score >= 80 THEN 1 ELSE 0 END,
       last_updated = datetime('now')`,
    [profileId, conceptId, score, 0, 0, isCorrect ? 1 : 0]
  );
}

// ─── Attempt Operations ───────────────────────────────────────────────────────

export async function recordAttempt(attempt: {
  op_id: string; profile_id: string; question_id: string;
  concept_id: string; option_id: string; is_correct: boolean;
  time_taken_ms?: number; hint_used?: boolean;
}) {
  const db = getUserDb();
  await db.runAsync(
    `INSERT OR IGNORE INTO attempts (op_id, profile_id, question_id, concept_id, option_id, is_correct, time_taken_ms, hint_used)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [attempt.op_id, attempt.profile_id, attempt.question_id, attempt.concept_id,
     attempt.option_id, attempt.is_correct ? 1 : 0,
     attempt.time_taken_ms ?? null, attempt.hint_used ? 1 : 0]
  );
}

export async function getAttempts(profileId: string, conceptId: string) {
  const db = getUserDb();
  return db.getAllAsync<any>(
    'SELECT * FROM attempts WHERE profile_id = ? AND concept_id = ? ORDER BY created_at ASC',
    [profileId, conceptId]
  );
}

// ─── Outbox ───────────────────────────────────────────────────────────────────

export async function enqueueOp(op: {
  op_id: string; device_id: string; profile_id: string;
  op_type: string; payload: object; local_seq: number;
}) {
  const db = getUserDb();
  await db.runAsync(
    `INSERT OR IGNORE INTO outbox (op_id, device_id, profile_id, op_type, payload, local_seq)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [op.op_id, op.device_id, op.profile_id, op.op_type, JSON.stringify(op.payload), op.local_seq]
  );
}

export async function getPendingOps(limit = 50) {
  const db = getUserDb();
  return db.getAllAsync<any>('SELECT * FROM outbox WHERE acked = 0 ORDER BY local_seq ASC LIMIT ?', [limit]);
}

export async function ackOps(opIds: string[]) {
  if (!opIds.length) return;
  const db = getUserDb();
  const placeholders = opIds.map(() => '?').join(',');
  await db.runAsync(`UPDATE outbox SET acked = 1 WHERE op_id IN (${placeholders})`, opIds);
}

// ─── Content DB queries ───────────────────────────────────────────────────────

export async function getCareers(): Promise<any[]> {
  const db = getContentDb();
  const rows = await db.getAllAsync<any>('SELECT * FROM careers');
  return rows.map(r => ({
    ...r,
    tags: JSON.parse(r.tags || '[]'),
    skills_needed: JSON.parse(r.skills_needed || '[]'),
    earn_block: JSON.parse(r.earn_block || '{}'),
  }));
}

export async function getOpportunities(stateCode?: string): Promise<any[]> {
  const db = getContentDb();
  const rows = await db.getAllAsync<any>('SELECT * FROM opportunities');
  return rows
    .filter(o => !stateCode || !JSON.parse(o.state_scope || '[]').length ||
      JSON.parse(o.state_scope).includes(stateCode))
    .map(o => ({...o, eligibility_rules: JSON.parse(o.eligibility_rules || '{}')}));
}

export async function getLesson(lessonId: string) {
  const db = getContentDb();
  return db.getFirstAsync<any>('SELECT * FROM lessons WHERE id = ?', [lessonId]);
}

export async function getQuestionsForConcept(conceptId: string): Promise<any[]> {
  const db = getContentDb();
  const rows = await db.getAllAsync<any>('SELECT * FROM questions WHERE concept_id = ?', [conceptId]);
  return rows.map(q => ({...q, options: JSON.parse(q.options || '[]')}));
}

export async function getMisconception(questionId: string, optionIndex: number) {
  const db = getContentDb();
  return db.getFirstAsync<any>(
    'SELECT * FROM misconceptions WHERE question_id = ? AND option_id = ?',
    [questionId, optionIndex]
  );
}

export async function getTryItActivities(careerFamily?: string): Promise<any[]> {
  const db = getContentDb();
  if (careerFamily) {
    const rows = await db.getAllAsync<any>('SELECT * FROM tryit_activities WHERE career_family = ?', [careerFamily]);
    return rows.map(a => ({...a, tasks: JSON.parse(a.tasks || '[]')}));
  }
  const rows = await db.getAllAsync<any>('SELECT * FROM tryit_activities');
  return rows.map(a => ({...a, tasks: JSON.parse(a.tasks || '[]')}));
}

export async function searchCareers(query: string): Promise<any[]> {
  const db = getContentDb();
  const rows = await db.getAllAsync<any>(
    `SELECT c.* FROM careers_fts f JOIN careers c ON f.id = c.id WHERE careers_fts MATCH ? LIMIT 10`,
    [query + '*']
  );
  return rows.map(r => ({...r, tags: JSON.parse(r.tags || '[]')}));
}
