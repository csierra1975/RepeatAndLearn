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
ALTER TABLE users ADD COLUMN IF NOT EXISTS correction boolean NOT NULL DEFAULT false;
-- How the app looks.
ALTER TABLE users ADD COLUMN IF NOT EXISTS theme text NOT NULL DEFAULT 'entrenador';
ALTER TABLE users ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'dia';
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  last_used_at timestamptz NOT NULL DEFAULT now()
);
-- Whether the person asked to stay signed in after closing the browser.
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS remember boolean NOT NULL DEFAULT false;
-- One link per request to set a new password; only its fingerprint is stored.
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
-- Accounts asked for and not confirmed yet. There is no account until the emailed link is opened and the
-- password written again, so nobody has one with an email that is not theirs.
CREATE TABLE IF NOT EXISTS registrations (
  token_hash text PRIMARY KEY,
  email text NOT NULL,
  password_hash text NOT NULL,
  speak_language text NOT NULL,
  learn_language text NOT NULL,
  remember boolean NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS registrations_email ON registrations (email);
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
-- One practice with voice correction. Without a page it is a random or review session.
CREATE TABLE IF NOT EXISTS practice_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES books ON DELETE CASCADE,
  page int,
  per_page int NOT NULL,
  signature text,
  speak text NOT NULL,
  learn text NOT NULL,
  rhythm text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  pauses int,
  score int,
  good int,
  total int,
  completed boolean NOT NULL DEFAULT false,
  mastered boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS practice_runs_book ON practice_runs (user_id, book_id);
CREATE TABLE IF NOT EXISTS phrase_results (
  run_id uuid NOT NULL REFERENCES practice_runs ON DELETE CASCADE,
  phrase_id bigint NOT NULL REFERENCES phrases ON DELETE CASCADE,
  score int NOT NULL,
  heard text NOT NULL,
  missing jsonb NOT NULL,
  paused boolean NOT NULL,
  peeked boolean NOT NULL,
  PRIMARY KEY (run_id, phrase_id)
);
CREATE TABLE IF NOT EXISTS phrase_reviews (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  phrase_id bigint NOT NULL REFERENCES phrases ON DELETE CASCADE,
  speak text NOT NULL,
  learn text NOT NULL,
  step int NOT NULL,
  due date NOT NULL,
  graded date NOT NULL,
  PRIMARY KEY (user_id, phrase_id, speak, learn)
);
CREATE TABLE IF NOT EXISTS imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- An aprendizaje: from the language spoken to the one being learned. One per pair of languages; users
-- keeps which one is active and, in speak_language and learn_language, the direction being practised.
CREATE TABLE IF NOT EXISTS learnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  base_language text NOT NULL,
  target_language text NOT NULL,
  -- Phrases and words to practise each day.
  daily_goal int NOT NULL DEFAULT 30,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (base_language <> target_language)
);
CREATE UNIQUE INDEX IF NOT EXISTS learnings_pair
  ON learnings (user_id, least(base_language, target_language), greatest(base_language, target_language));
ALTER TABLE users ADD COLUMN IF NOT EXISTS learning_id uuid REFERENCES learnings ON DELETE SET NULL;
-- Accounts from before: the pair they are practising, and one more for each other pair with results.
UPDATE users SET learn_language = CASE WHEN speak_language = 'en' THEN 'es' ELSE 'en' END
  WHERE speak_language = learn_language;
INSERT INTO learnings (user_id, base_language, target_language)
  SELECT id, speak_language, learn_language FROM users WHERE learning_id IS NULL
  ON CONFLICT DO NOTHING;
INSERT INTO learnings (user_id, base_language, target_language)
  SELECT r.user_id, r.speak, r.learn
  FROM (SELECT user_id, speak, learn FROM practice_runs UNION SELECT user_id, speak, learn FROM phrase_reviews) r
  JOIN users u ON u.id = r.user_id AND u.learning_id IS NULL
  WHERE r.speak <> r.learn
  ON CONFLICT DO NOTHING;
UPDATE users u SET learning_id = l.id FROM learnings l
  WHERE u.learning_id IS NULL AND l.user_id = u.id
    AND least(l.base_language, l.target_language) = least(u.speak_language, u.learn_language)
    AND greatest(l.base_language, l.target_language) = greatest(u.speak_language, u.learn_language);
-- The language the person speaks. One for the whole account.
ALTER TABLE users ADD COLUMN IF NOT EXISTS base_language text;
UPDATE users u SET base_language = coalesce((SELECT l.base_language FROM learnings l WHERE l.id = u.learning_id), u.speak_language)
  WHERE u.base_language IS NULL;
-- The language the Biblioteca opens in. Accounts from before: the first one they learned.
ALTER TABLE users ADD COLUMN IF NOT EXISTS default_language text;
UPDATE users u SET default_language = coalesce(
    (SELECT CASE WHEN l.base_language = u.base_language THEN l.target_language ELSE l.base_language END FROM learnings l
     WHERE l.user_id = u.id AND u.base_language IN (l.base_language, l.target_language) ORDER BY l.created_at, l.id LIMIT 1),
    CASE WHEN u.base_language = 'en' THEN 'es' ELSE 'en' END)
  WHERE u.default_language IS NULL;
-- A book is a draft until it is closed; «targets» are the languages it is translated into.
ALTER TABLE books ADD COLUMN IF NOT EXISTS closed boolean NOT NULL DEFAULT true;
ALTER TABLE books ADD COLUMN IF NOT EXISTS targets text[] NOT NULL DEFAULT '{}';
-- The ready-made books of situations belong to nobody: everybody reads them and nobody changes them.
ALTER TABLE books ALTER COLUMN owner_id DROP NOT NULL;
ALTER TABLE books ADD COLUMN IF NOT EXISTS situation text UNIQUE;
-- An aprendizaje, as people see it: a title, a language and the books chosen for it. Its favourites,
-- notes and reviews are those of the language, in «learnings», shared with the others of that language.
CREATE TABLE IF NOT EXISTS courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS courses_owner ON courses (user_id, created_at);
ALTER TABLE courses ADD COLUMN IF NOT EXISTS level text NOT NULL DEFAULT 'principiante';
CREATE TABLE IF NOT EXISTS course_books (
  course_id uuid NOT NULL REFERENCES courses ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES books ON DELETE CASCADE,
  PRIMARY KEY (course_id, book_id)
);
-- The aprendizaje a run was practised in, for its statistics; empty in those from before, which count in
-- all of them. Not a reference: deleting an aprendizaje keeps what was practised.
ALTER TABLE practice_runs ADD COLUMN IF NOT EXISTS course_id uuid;
-- Pages gone through to the end with «Solo escuchar»: nothing is recorded, so they have no marks.
CREATE TABLE IF NOT EXISTS page_listens (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES books ON DELETE CASCADE,
  course_id uuid,
  page int NOT NULL,
  signature text NOT NULL,
  speak text NOT NULL,
  learn text NOT NULL,
  listened_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS page_listens_book ON page_listens (user_id, book_id);
-- «Oído»: a phrase heard without seeing it. Only the mark is kept, not what was written.
CREATE TABLE IF NOT EXISTS ear_results (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES books ON DELETE CASCADE,
  course_id uuid,
  phrase_id bigint NOT NULL REFERENCES phrases ON DELETE CASCADE,
  speak text NOT NULL,
  learn text NOT NULL,
  score int NOT NULL,
  answered_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ear_results_book ON ear_results (user_id, book_id);
-- «Variaciones» keeps its marks here too: which variation of the phrase it was. Empty for «Oído».
ALTER TABLE ear_results ADD COLUMN IF NOT EXISTS variant int;
-- «Conversación»: the mark of one line of a written dialogue.
CREATE TABLE IF NOT EXISTS conversation_results (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES books ON DELETE CASCADE,
  course_id uuid,
  dialogue text NOT NULL,
  line int NOT NULL,
  speak text NOT NULL,
  learn text NOT NULL,
  score int NOT NULL,
  answered_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversation_results_book ON conversation_results (user_id, book_id);
-- A practice of phrases from several books (favourites, today's review) has no book.
ALTER TABLE practice_runs ALTER COLUMN book_id DROP NOT NULL;
-- A favourite is a phrase of a book or something else with a key of its own (the grammar guide).
CREATE TABLE IF NOT EXISTS favorites (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  phrase_id bigint REFERENCES phrases ON DELETE CASCADE,
  item text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((phrase_id IS NULL) <> (item IS NULL)),
  UNIQUE (learning_id, phrase_id),
  UNIQUE (learning_id, item)
);
CREATE TABLE IF NOT EXISTS phrase_notes (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  phrase_id bigint NOT NULL REFERENCES phrases ON DELETE CASCADE,
  content text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (learning_id, phrase_id)
);
-- The person's notes on topics and expressions of the grammar guide.
CREATE TABLE IF NOT EXISTS grammar_notes (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  item text NOT NULL,
  content text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (learning_id, item)
);
CREATE TABLE IF NOT EXISTS note_sections (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  name text NOT NULL
);
CREATE TABLE IF NOT EXISTS notes (
  id bigserial PRIMARY KEY,
  section_id bigint NOT NULL REFERENCES note_sections ON DELETE CASCADE,
  content text NOT NULL
);
-- Vocabulary. «lang» is the language of the word; the step and dates work as in phrase_reviews.
CREATE TABLE IF NOT EXISTS words (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  word text NOT NULL,
  lang text NOT NULL,
  meaning text NOT NULL,
  phrase_id bigint REFERENCES phrases ON DELETE SET NULL,
  step int NOT NULL DEFAULT 0,
  due date,
  graded date,
  lapsed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS words_once ON words (learning_id, lang, lower(word));
-- The words of the fichas the person has found in the drawing, by language.
CREATE TABLE IF NOT EXISTS card_words (
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  lang text NOT NULL,
  word text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (learning_id, lang, word)
);
-- The market: books people publish for everybody. What others see and copy is the version published, in
-- «content», not the book its author goes on changing.
ALTER TABLE users ADD COLUMN IF NOT EXISTS public_name text;
CREATE UNIQUE INDEX IF NOT EXISTS users_public_name ON users (lower(public_name));
-- Set when the person first publishes a book or a review: from then on the nick stays.
ALTER TABLE users ADD COLUMN IF NOT EXISTS public_name_locked boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS market_books (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id uuid NOT NULL UNIQUE REFERENCES books ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('personalizado', 'situacion')),
  level text NOT NULL,
  base_language text NOT NULL,
  -- [{ id, text, automatic }]: «id» never changes nor is used again, so copies know which phrase is which.
  content jsonb NOT NULL,
  phrase_count int NOT NULL,
  -- How many phrases are in each language.
  languages jsonb NOT NULL,
  version int NOT NULL DEFAULT 1,
  published boolean NOT NULL DEFAULT true,
  -- Taken down by whoever runs the app: its author cannot publish it again.
  removed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS market_books_author ON market_books (author_id);
-- A copy of a book of the market: it is practised like any other but its phrases cannot be changed. It
-- stays when the original goes away.
ALTER TABLE books ADD COLUMN IF NOT EXISTS copied boolean NOT NULL DEFAULT false;
ALTER TABLE books ADD COLUMN IF NOT EXISTS market_id uuid REFERENCES market_books ON DELETE SET NULL;
ALTER TABLE books ADD COLUMN IF NOT EXISTS market_version int;
-- The version the person chose not to update to, so it is not offered again.
ALTER TABLE books ADD COLUMN IF NOT EXISTS market_skipped int;
CREATE UNIQUE INDEX IF NOT EXISTS books_copy_once ON books (market_id, owner_id);
CREATE TABLE IF NOT EXISTS market_reviews (
  id bigserial PRIMARY KEY,
  market_id uuid NOT NULL REFERENCES market_books ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  stars int NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment text NOT NULL DEFAULT '',
  -- The version of the book it is about.
  version int NOT NULL,
  removed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (market_id, user_id)
);
-- For those who had published before nicks were kept for good.
UPDATE users u SET public_name_locked = true
  WHERE NOT public_name_locked AND public_name IS NOT NULL
    AND (EXISTS (SELECT 1 FROM market_books WHERE author_id = u.id) OR EXISTS (SELECT 1 FROM market_reviews WHERE user_id = u.id));
-- What people report, of a book or of one of its reviews, until it is looked at.
CREATE TABLE IF NOT EXISTS market_reports (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  market_id uuid NOT NULL REFERENCES market_books ON DELETE CASCADE,
  review_id bigint REFERENCES market_reviews ON DELETE CASCADE,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS market_reports_once ON market_reports (user_id, market_id, coalesce(review_id, 0));
-- Who administers the app, and who may not publish while something is looked at. An administrator looks at
-- reports, blocks people and hides books; a superadministrator also names administrators and sets up the app.
ALTER TABLE users ADD COLUMN IF NOT EXISTS admin boolean NOT NULL DEFAULT false;
-- The account there was when these roles appeared, if it was the only one, is the first superadministrator:
-- this runs once, with the column. ADMIN_EMAILS names more.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = current_schema() AND table_name = 'users' AND column_name = 'superadmin') THEN
    ALTER TABLE users ADD COLUMN superadmin boolean NOT NULL DEFAULT false;
    UPDATE users SET superadmin = true WHERE (SELECT count(*) FROM users) = 1;
  END IF;
END $$;
ALTER TABLE users ADD COLUMN IF NOT EXISTS blocked_at timestamptz;
-- What an administrator turns on and off from the app.
CREATE TABLE IF NOT EXISTS settings (
  name text PRIMARY KEY,
  value jsonb NOT NULL
);
-- Who did what in the administration.
CREATE TABLE IF NOT EXISTS admin_actions (
  id bigserial PRIMARY KEY,
  actor_id uuid REFERENCES users ON DELETE SET NULL,
  action text NOT NULL,
  user_id uuid REFERENCES users ON DELETE SET NULL,
  detail text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Fingerprints of the emails of blocked accounts that have been deleted, and of hidden books, so neither
-- comes back as new.
CREATE TABLE IF NOT EXISTS blocked_emails (
  email_hash text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS hidden_books (
  market_id uuid PRIMARY KEY,
  email_hash text NOT NULL,
  title_hash text NOT NULL,
  phrase_hashes text[] NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS hidden_reviews (
  review_id bigint PRIMARY KEY,
  market_id uuid NOT NULL,
  email_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- The second step of who administers: a code sent by email.
CREATE TABLE IF NOT EXISTS login_codes (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  code_hash text NOT NULL,
  remember boolean NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS practice_days (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  day date NOT NULL,
  count int NOT NULL,
  PRIMARY KEY (learning_id, day)
);
-- Activities: a set of exercises, in the order they are done. «json» and not «jsonb», which would lose the
-- order of the groups an exercise may have.
CREATE TABLE IF NOT EXISTS activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  title text NOT NULL,
  subtitle text NOT NULL,
  description text NOT NULL,
  level text NOT NULL,
  language text NOT NULL,
  color text NOT NULL,
  exercises json NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS activities_owner ON activities (user_id, created_at);
-- The ready-made activity it was copied from, the name of its file.
ALTER TABLE activities ADD COLUMN IF NOT EXISTS ready text;
CREATE UNIQUE INDEX IF NOT EXISTS activities_ready_once ON activities (user_id, ready);
-- The last mark of each exercise since the activity was started.
CREATE TABLE IF NOT EXISTS activity_marks (
  activity_id uuid NOT NULL REFERENCES activities ON DELETE CASCADE,
  exercise text NOT NULL,
  good int NOT NULL,
  total int NOT NULL,
  PRIMARY KEY (activity_id, exercise)
);
-- AI assistants. Each program registers itself before asking a person for access.
CREATE TABLE IF NOT EXISTS assistant_clients (
  id text PRIMARY KEY,
  name text NOT NULL,
  redirect_uris text[] NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- What a person has accepted, until the program changes it for its keys. Used once.
CREATE TABLE IF NOT EXISTS assistant_codes (
  code_hash text PRIMARY KEY,
  client_id text NOT NULL REFERENCES assistant_clients ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  redirect_uri text NOT NULL,
  challenge text NOT NULL,
  can_create boolean NOT NULL,
  expires_at timestamptz NOT NULL
);
-- An assistant connected to an account.
CREATE TABLE IF NOT EXISTS assistants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  client_id text NOT NULL REFERENCES assistant_clients ON DELETE CASCADE,
  can_create boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);
CREATE INDEX IF NOT EXISTS assistants_user ON assistants (user_id);
-- Its keys, only as fingerprints: one to work with, which lasts little, and one to ask for the next.
CREATE TABLE IF NOT EXISTS assistant_tokens (
  token_hash text PRIMARY KEY,
  assistant_id uuid NOT NULL REFERENCES assistants ON DELETE CASCADE,
  refresh boolean NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
CREATE INDEX IF NOT EXISTS assistant_tokens_assistant ON assistant_tokens (assistant_id);
-- What a list of phrases is about. Its name is asked for when it is made; those from before may have none.
ALTER TABLE books ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
-- Besides books (lists of phrases and situations), an aprendizaje holds activities, fichas and expressions.
CREATE TABLE IF NOT EXISTS course_activities (
  course_id uuid NOT NULL REFERENCES courses ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES activities ON DELETE CASCADE,
  PRIMARY KEY (course_id, activity_id)
);
CREATE TABLE IF NOT EXISTS course_cards (
  course_id uuid NOT NULL REFERENCES courses ON DELETE CASCADE,
  card text NOT NULL,
  PRIMARY KEY (course_id, card)
);
-- Phrasal verbs, idioms and the like of the grammar guide, by the key they have there.
CREATE TABLE IF NOT EXISTS course_items (
  course_id uuid NOT NULL REFERENCES courses ON DELETE CASCADE,
  item text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (course_id, item)
);
-- How well each one is known, for every aprendizaje of the language. The step and dates work as in words;
-- «first» is the day it was seen for the first time, to bring only a few new ones a day.
CREATE TABLE IF NOT EXISTS item_reviews (
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  item text NOT NULL,
  step int NOT NULL,
  due date NOT NULL,
  graded date NOT NULL,
  first date NOT NULL,
  lapsed boolean NOT NULL,
  PRIMARY KEY (learning_id, item)
);
-- The situations and fichas each person has taken from the market into their Biblioteca (see library.ts).
CREATE TABLE IF NOT EXISTS library_items (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('situation', 'card')),
  item text NOT NULL,
  added_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (user_id, kind, item)
);
-- The activities people publish. «content» is what was published, not the activity its author goes on changing.
CREATE TABLE IF NOT EXISTS market_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid NOT NULL UNIQUE REFERENCES activities ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  -- The language of its explanations: only who speaks it sees it.
  base_language text NOT NULL,
  language text NOT NULL,
  content jsonb NOT NULL,
  published boolean NOT NULL DEFAULT true,
  -- Taken down by whoever runs the app: its author cannot publish it again.
  removed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- A copy of an activity someone published: it cannot be changed, and stays when the original goes away.
ALTER TABLE activities ADD COLUMN IF NOT EXISTS copied boolean NOT NULL DEFAULT false;
ALTER TABLE activities ADD COLUMN IF NOT EXISTS market_id uuid REFERENCES market_activities ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS activities_copy_once ON activities (user_id, market_id);
CREATE TABLE IF NOT EXISTS activity_reports (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  market_id uuid NOT NULL REFERENCES market_activities ON DELETE CASCADE,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, market_id)
);
-- A list its owner made as a situation: it works like any list, and goes with the situations.
ALTER TABLE books ADD COLUMN IF NOT EXISTS as_situation boolean NOT NULL DEFAULT false;
`;

export type Db = pg.Pool;
export type Tx = pg.PoolClient;

/**
 * PostgreSQL in Docker only creates its database the first time it starts with an empty volume. If that
 * start is cut short, or the volume comes from somewhere else, the database is never made, so make it here.
 */
async function createDatabaseIfMissing(connectionString: string): Promise<void> {
  const client = new pg.Client({ connectionString });
  try {
    await client.connect();
    await client.end();
    return;
  } catch (error) {
    if ((error as { code?: string }).code !== '3D000') throw error; // 3D000: the database does not exist
  }
  const url = new URL(connectionString);
  const name = decodeURIComponent(url.pathname.slice(1));
  url.pathname = '/postgres';
  const server = new pg.Client({ connectionString: url.href });
  await server.connect();
  try {
    await server.query(`CREATE DATABASE ${pg.escapeIdentifier(name)}`);
  } catch (error) {
    if ((error as { code?: string }).code !== '42P04') throw error; // 42P04: somebody else just created it
  } finally {
    await server.end();
  }
}

export async function openDb(connectionString: string): Promise<Db> {
  await createDatabaseIfMissing(connectionString);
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
