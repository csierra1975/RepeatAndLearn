import pg from 'pg';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  speak_language text NOT NULL DEFAULT 'es',
  learn_language text NOT NULL DEFAULT 'en',
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Playback rhythm (added after the first version of the table).
ALTER TABLE users ADD COLUMN IF NOT EXISTS rhythm text NOT NULL DEFAULT 'normal';
ALTER TABLE users ADD COLUMN IF NOT EXISTS think_seconds real NOT NULL DEFAULT 2;
ALTER TABLE users ADD COLUMN IF NOT EXISTS calm_seconds real NOT NULL DEFAULT 0.8;
ALTER TABLE users ADD COLUMN IF NOT EXISTS rest_seconds real NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  last_used_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS books (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  collection text NOT NULL,
  -- Optional: every book is already named by its number inside the collection.
  title text NOT NULL DEFAULT '',
  level text NOT NULL CHECK (level IN ('principiante', 'medio', 'avanzado')),
  base_language text NOT NULL,
  phrases_per_page int NOT NULL CHECK (phrases_per_page BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS books_owner ON books (owner_id, created_at);
CREATE TABLE IF NOT EXISTS phrases (
  id bigserial PRIMARY KEY,
  book_id uuid NOT NULL REFERENCES books ON DELETE CASCADE,
  position int NOT NULL,
  code text NOT NULL,
  UNIQUE (book_id, code)
);
CREATE INDEX IF NOT EXISTS phrases_order ON phrases (book_id, position);
CREATE TABLE IF NOT EXISTS phrase_texts (
  phrase_id bigint NOT NULL REFERENCES phrases ON DELETE CASCADE,
  lang text NOT NULL,
  content text NOT NULL,
  automatic boolean NOT NULL DEFAULT false,
  PRIMARY KEY (phrase_id, lang)
);
CREATE TABLE IF NOT EXISTS imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
`;

export type Db = pg.Pool;
export type Tx = pg.PoolClient;

export async function openDb(connectionString: string): Promise<Db> {
  const db = new pg.Pool({ connectionString });
  await db.query(SCHEMA);
  return db;
}

export async function transaction<T>(db: Db, work: (tx: Tx) => Promise<T>): Promise<T> {
  const tx = await db.connect();
  try {
    await tx.query('BEGIN');
    const result = await work(tx);
    await tx.query('COMMIT');
    return result;
  } catch (error) {
    await tx.query('ROLLBACK');
    throw error;
  } finally {
    tx.release();
  }
}
