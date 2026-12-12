// One-time migration: copy legacy SQLite data (server/data/projectmentor.sqlite)
// into PostgreSQL (DATABASE_URL). Importing ./store.mjs initializes the
// PostgreSQL tables and, when they are empty, performs the copy automatically.
// Re-running is safe: once PostgreSQL has users, the migration is skipped.
import process from 'node:process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const serverDir = dirname(fileURLToPath(import.meta.url))
const projectDir = resolve(serverDir, '..')
for (const envFile of [resolve(serverDir, '.env'), resolve(projectDir, '.env')]) {
  try { process.loadEnvFile(envFile) }
  catch (error) { if (error.code !== 'ENOENT') throw error }
}

const { pool, databasePath, close } = await import('./store.mjs')
const { DatabaseSync } = await import('node:sqlite')
const legacyPath = resolve(projectDir, 'server/data/projectmentor.sqlite')
const legacy = new DatabaseSync(legacyPath, { readOnly: true })
const tables = ['users', 'profiles', 'faculty_profiles', 'projects', 'runs', 'milestone_progress', 'mentor_messages', 'reports', 'mentor_summaries', 'project_mentors', 'faculty_notes', 'sessions', 'password_reset_tokens', 'doubt_sessions', 'doubt_session_notifications']
try {
  console.log(`PostgreSQL target: ${databasePath}`)
  let mismatches = 0
  for (const table of tables) {
    const sqliteCount = legacy.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n
    const pgCount = (await pool.query(`SELECT COUNT(*)::int AS n FROM ${table}`)).rows[0].n
    console.log(`${table}: sqlite=${sqliteCount} postgres=${pgCount}${pgCount >= sqliteCount ? '' : '  <-- MISMATCH'}`)
    if (pgCount < sqliteCount) mismatches += 1
  }
  if (mismatches) { console.error(`${mismatches} table(s) have fewer rows in PostgreSQL than in SQLite.`); process.exitCode = 1 }
  else console.log('Migration verified: PostgreSQL contains all legacy SQLite rows.')
} finally {
  legacy.close()
  await close()
}
