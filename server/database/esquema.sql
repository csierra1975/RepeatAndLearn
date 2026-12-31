-- The whole schema of the database, always up to date: crear.sh makes a new database from this file. A change is
-- written in its table, not added at the end, and also as a migration for the databases there are already.

-- The migrations this database already has (see migraciones/LEEME.md).
CREATE TABLE migrations (
  name text PRIMARY KEY,
  run_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  speak_language text NOT NULL DEFAULT 'es',
  learn_language text NOT NULL DEFAULT 'en',
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Playback rhythm.
  rhythm text NOT NULL DEFAULT 'normal',
  think_seconds real NOT NULL DEFAULT 2,
  -- These two are not used now: both pauses last the same for everybody.
  calm_seconds real NOT NULL DEFAULT 0.8,
  rest_seconds real NOT NULL DEFAULT 1,
  correction boolean NOT NULL DEFAULT false,
  -- How the app looks.
  theme text NOT NULL DEFAULT 'entrenador',
  mode text NOT NULL DEFAULT 'dia',
  -- The language the person speaks. One for the whole account.
  base_language text,
  -- The language the Biblioteca opens in.
  default_language text,
  -- The nick others see in the market.
  public_name text,
  -- Set when the person first publishes a book or a review: from then on the nick stays.
  public_name_locked boolean NOT NULL DEFAULT false,
  -- Who administers the app, and who may not publish while something is looked at. An administrator looks at
  -- reports, blocks people and hides books; a superadministrator also names administrators and sets up the app.
  admin boolean NOT NULL DEFAULT false,
  superadmin boolean NOT NULL DEFAULT false,
  blocked_at timestamptz,
  -- One email a day, to who asks for it, when their study guide has something for that day and it is not done.
  guide_reminder boolean NOT NULL DEFAULT false,
  -- Where the person is, to know which day and hour it is for them.
  time_zone text,
  -- The last day the reminder was sent.
  guide_reminded date
);
CREATE UNIQUE INDEX users_public_name ON users (lower(public_name));

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  last_used_at timestamptz NOT NULL DEFAULT now(),
  -- Whether the person asked to stay signed in after closing the browser.
  remember boolean NOT NULL DEFAULT false
);

-- One link per request to set a new password; only its fingerprint is stored.
CREATE TABLE password_resets (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

-- Accounts asked for and not confirmed yet. There is no account until the emailed link is opened and the
-- password written again, so nobody has one with an email that is not theirs.
CREATE TABLE registrations (
  token_hash text PRIMARY KEY,
  email text NOT NULL,
  password_hash text NOT NULL,
  speak_language text NOT NULL,
  learn_language text NOT NULL,
  remember boolean NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX registrations_email ON registrations (email);

CREATE TABLE books (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- The ready-made books of situations belong to nobody: everybody reads them and nobody changes them.
  owner_id uuid REFERENCES users ON DELETE CASCADE,
  collection text NOT NULL,
  -- Optional: every book is already named by its number inside the collection.
  title text NOT NULL DEFAULT '',
  level text NOT NULL CHECK (level IN ('principiante', 'medio', 'avanzado')),
  base_language text NOT NULL,
  phrases_per_page int NOT NULL CHECK (phrases_per_page BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- A book is a draft until it is closed; «targets» are the languages it is translated into.
  closed boolean NOT NULL DEFAULT true,
  targets text[] NOT NULL DEFAULT '{}',
  -- The name of its file, in the ready-made ones.
  situation text UNIQUE,
  -- A copy of a book of the market: it is practised like any other but its phrases cannot be changed. It
  -- stays when the original goes away.
  copied boolean NOT NULL DEFAULT false,
  market_version int,
  -- The version the person chose not to update to, so it is not offered again.
  market_skipped int,
  -- What a list of phrases is about.
  description text NOT NULL DEFAULT '',
  -- A list its owner made as a situation: it works like any list, and goes with the situations.
  as_situation boolean NOT NULL DEFAULT false
);
CREATE INDEX books_owner ON books (owner_id, created_at);

CREATE TABLE phrases (
  id bigserial PRIMARY KEY,
  book_id uuid NOT NULL REFERENCES books ON DELETE CASCADE,
  position int NOT NULL,
  code text NOT NULL,
  UNIQUE (book_id, code)
);
CREATE INDEX phrases_order ON phrases (book_id, position);

-- About how many seconds it takes to say a phrase, from its letters: some 15 a second, and never less than one.
CREATE FUNCTION phrase_seconds(said text) RETURNS real LANGUAGE sql IMMUTABLE AS $$
  SELECT round(greatest(1, length(said) / 15.0), 1)::real
$$;

CREATE TABLE phrase_texts (
  phrase_id bigint NOT NULL REFERENCES phrases ON DELETE CASCADE,
  lang text NOT NULL,
  content text NOT NULL,
  automatic boolean NOT NULL DEFAULT false,
  seconds real NOT NULL GENERATED ALWAYS AS (phrase_seconds(content)) STORED,
  PRIMARY KEY (phrase_id, lang)
);

-- One practice with voice correction. Without a page it is a random or review session.
CREATE TABLE practice_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  -- None when the phrases are from several books (favourites, today's review).
  book_id uuid REFERENCES books ON DELETE CASCADE,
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
  mastered boolean NOT NULL DEFAULT false,
  -- The aprendizaje it was practised in, for its statistics; one without it counts in all of them. Not a reference: deleting an aprendizaje keeps what was practised.
  course_id uuid
);
CREATE INDEX practice_runs_book ON practice_runs (user_id, book_id);

CREATE TABLE phrase_results (
  run_id uuid NOT NULL REFERENCES practice_runs ON DELETE CASCADE,
  phrase_id bigint NOT NULL REFERENCES phrases ON DELETE CASCADE,
  score int NOT NULL,
  heard text NOT NULL,
  missing jsonb NOT NULL,
  paused boolean NOT NULL,
  peeked boolean NOT NULL,
  PRIMARY KEY (run_id, phrase_id)
);
CREATE INDEX phrase_results_phrase ON phrase_results (phrase_id);

CREATE TABLE phrase_reviews (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  phrase_id bigint NOT NULL REFERENCES phrases ON DELETE CASCADE,
  speak text NOT NULL,
  learn text NOT NULL,
  step int NOT NULL,
  due date NOT NULL,
  graded date NOT NULL,
  PRIMARY KEY (user_id, phrase_id, speak, learn)
);
CREATE INDEX phrase_reviews_phrase ON phrase_reviews (phrase_id);

CREATE TABLE imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- An aprendizaje: from the language spoken to the one being learned. One per pair of languages; users
-- keeps which one is active and, in speak_language and learn_language, the direction being practised.
CREATE TABLE learnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  base_language text NOT NULL,
  target_language text NOT NULL,
  -- Phrases and words to practise each day.
  daily_goal int NOT NULL DEFAULT 30,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (base_language <> target_language)
);
CREATE UNIQUE INDEX learnings_pair
  ON learnings (user_id, least(base_language, target_language), greatest(base_language, target_language));
-- The active one. Here because each table points at the other.
ALTER TABLE users ADD COLUMN learning_id uuid REFERENCES learnings ON DELETE SET NULL;

-- An aprendizaje, as people see it: a title, a language and the books chosen for it. Its favourites,
-- notes and reviews are those of the language, in «learnings», shared with the others of that language.
CREATE TABLE courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  level text NOT NULL DEFAULT 'principiante'
);
CREATE INDEX courses_owner ON courses (user_id, created_at);

CREATE TABLE course_books (
  course_id uuid NOT NULL REFERENCES courses ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES books ON DELETE CASCADE,
  PRIMARY KEY (course_id, book_id)
);

-- Pages gone through to the end with «Solo escuchar»: nothing is recorded, so they have no marks.
CREATE TABLE page_listens (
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
CREATE INDEX page_listens_book ON page_listens (user_id, book_id);

-- «Oído»: a phrase heard without seeing it. Only the mark is kept, not what was written.
CREATE TABLE ear_results (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES books ON DELETE CASCADE,
  course_id uuid,
  phrase_id bigint NOT NULL REFERENCES phrases ON DELETE CASCADE,
  speak text NOT NULL,
  learn text NOT NULL,
  score int NOT NULL,
  answered_at timestamptz NOT NULL DEFAULT now(),
  -- «Variaciones» keeps its marks here too: which variation of the phrase it was. Empty for «Oído».
  variant int
);
CREATE INDEX ear_results_book ON ear_results (user_id, book_id);
CREATE INDEX ear_results_phrase ON ear_results (phrase_id);

-- «Conversación»: the mark of one line of a written dialogue.
CREATE TABLE conversation_results (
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
CREATE INDEX conversation_results_book ON conversation_results (user_id, book_id);

-- A favourite is a phrase of a book or something else with a key of its own (the grammar guide).
CREATE TABLE favorites (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  phrase_id bigint REFERENCES phrases ON DELETE CASCADE,
  item text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((phrase_id IS NULL) <> (item IS NULL)),
  UNIQUE (learning_id, phrase_id),
  UNIQUE (learning_id, item)
);
CREATE INDEX favorites_phrase ON favorites (phrase_id);

CREATE TABLE phrase_notes (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  phrase_id bigint NOT NULL REFERENCES phrases ON DELETE CASCADE,
  content text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (learning_id, phrase_id)
);
CREATE INDEX phrase_notes_phrase ON phrase_notes (phrase_id);

-- The person's notes on topics and expressions of the grammar guide.
CREATE TABLE grammar_notes (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  item text NOT NULL,
  content text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (learning_id, item)
);

CREATE TABLE note_sections (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  name text NOT NULL
);

CREATE TABLE notes (
  id bigserial PRIMARY KEY,
  section_id bigint NOT NULL REFERENCES note_sections ON DELETE CASCADE,
  content text NOT NULL
);

-- Vocabulary. «lang» is the language of the word; the step and dates work as in phrase_reviews.
CREATE TABLE words (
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
  created_at timestamptz NOT NULL DEFAULT now(),
  favorite boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX words_once ON words (learning_id, lang, lower(word));
CREATE INDEX words_phrase ON words (phrase_id);

-- The words of the fichas the person has found in the drawing, by language.
CREATE TABLE card_words (
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  lang text NOT NULL,
  word text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (learning_id, lang, word)
);

-- The market: books people publish for everybody. What others see and copy is the version published, in
-- «content», not the book its author goes on changing.
CREATE TABLE market_books (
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
CREATE INDEX market_books_author ON market_books (author_id);
-- The one a book is a copy of. Here because each table points at the other.
ALTER TABLE books ADD COLUMN market_id uuid REFERENCES market_books ON DELETE SET NULL;
CREATE UNIQUE INDEX books_copy_once ON books (market_id, owner_id);

CREATE TABLE market_reviews (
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

-- What people report, of a book or of one of its reviews, until it is looked at.
CREATE TABLE market_reports (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  market_id uuid NOT NULL REFERENCES market_books ON DELETE CASCADE,
  review_id bigint REFERENCES market_reviews ON DELETE CASCADE,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX market_reports_once ON market_reports (user_id, market_id, coalesce(review_id, 0));

-- What an administrator turns on and off from the app.
CREATE TABLE settings (
  name text PRIMARY KEY,
  value jsonb NOT NULL
);

-- Who did what in the administration.
CREATE TABLE admin_actions (
  id bigserial PRIMARY KEY,
  actor_id uuid REFERENCES users ON DELETE SET NULL,
  action text NOT NULL,
  user_id uuid REFERENCES users ON DELETE SET NULL,
  detail text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Fingerprints of the emails of blocked accounts that have been deleted, and of hidden books, so neither
-- comes back as new.
CREATE TABLE blocked_emails (
  email_hash text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE hidden_books (
  market_id uuid PRIMARY KEY,
  email_hash text NOT NULL,
  title_hash text NOT NULL,
  phrase_hashes text[] NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE hidden_reviews (
  review_id bigint PRIMARY KEY,
  market_id uuid NOT NULL,
  email_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- The second step of who administers: a code sent by email.
CREATE TABLE login_codes (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  code_hash text NOT NULL,
  remember boolean NOT NULL,
  expires_at timestamptz NOT NULL
);

CREATE TABLE practice_days (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  learning_id uuid NOT NULL REFERENCES learnings ON DELETE CASCADE,
  day date NOT NULL,
  count int NOT NULL,
  PRIMARY KEY (learning_id, day)
);

-- Time studied, by day, language and activity, for «Mi progreso».
CREATE TABLE study_time (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  day date NOT NULL,
  lang text NOT NULL,
  kind text NOT NULL,
  -- The list of phrases or the activity, when there is one.
  item text NOT NULL DEFAULT '',
  seconds int NOT NULL,
  PRIMARY KEY (user_id, day, lang, kind, item)
);

-- Activities: a set of exercises, in the order they are done. «json» and not «jsonb», which would lose the
-- order of the groups an exercise may have.
CREATE TABLE activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  title text NOT NULL,
  subtitle text NOT NULL,
  description text NOT NULL,
  level text NOT NULL,
  language text NOT NULL,
  color text NOT NULL,
  exercises json NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  -- The ready-made activity it was copied from, the name of its file.
  ready text,
  -- A copy of an activity someone published: it cannot be changed, and stays when the original goes away.
  copied boolean NOT NULL DEFAULT false
);
CREATE INDEX activities_owner ON activities (user_id, created_at);
CREATE UNIQUE INDEX activities_ready_once ON activities (user_id, ready);

-- The last mark of each exercise since the activity was started.
CREATE TABLE activity_marks (
  activity_id uuid NOT NULL REFERENCES activities ON DELETE CASCADE,
  exercise text NOT NULL,
  good int NOT NULL,
  total int NOT NULL,
  -- Who did it: it can be somebody else, through a group.
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  -- Whether it is already part of a pass.
  counted boolean NOT NULL DEFAULT false,
  PRIMARY KEY (activity_id, user_id, exercise)
);

-- Each time an activity is gone through whole: the study guide counts them.
CREATE TABLE activity_passes (
  id bigserial PRIMARY KEY,
  activity_id uuid NOT NULL REFERENCES activities ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  done_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_passes_user ON activity_passes (user_id, activity_id);

-- The words of a ficha pressed since it was last completed.
CREATE TABLE card_seen (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  card text NOT NULL,
  lang text NOT NULL,
  word text NOT NULL,
  PRIMARY KEY (user_id, card, lang, word)
);

-- Each time a ficha is completed.
CREATE TABLE card_passes (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  card text NOT NULL,
  lang text NOT NULL,
  done_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX card_passes_user ON card_passes (user_id, card, lang);

-- AI assistants. Each program registers itself before asking a person for access.
CREATE TABLE assistant_clients (
  id text PRIMARY KEY,
  name text NOT NULL,
  redirect_uris text[] NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- What a person has accepted, until the program changes it for its keys. Used once.
CREATE TABLE assistant_codes (
  code_hash text PRIMARY KEY,
  client_id text NOT NULL REFERENCES assistant_clients ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  redirect_uri text NOT NULL,
  challenge text NOT NULL,
  can_create boolean NOT NULL,
  expires_at timestamptz NOT NULL
);

-- An assistant connected to an account.
CREATE TABLE assistants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  client_id text NOT NULL REFERENCES assistant_clients ON DELETE CASCADE,
  can_create boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);
CREATE INDEX assistants_user ON assistants (user_id);

-- Its keys, only as fingerprints: one to work with, which lasts little, and one to ask for the next.
CREATE TABLE assistant_tokens (
  token_hash text PRIMARY KEY,
  assistant_id uuid NOT NULL REFERENCES assistants ON DELETE CASCADE,
  refresh boolean NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
CREATE INDEX assistant_tokens_assistant ON assistant_tokens (assistant_id);

-- Besides books (lists of phrases and situations), an aprendizaje holds activities, fichas and expressions.
CREATE TABLE course_activities (
  course_id uuid NOT NULL REFERENCES courses ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES activities ON DELETE CASCADE,
  PRIMARY KEY (course_id, activity_id)
);

CREATE TABLE course_cards (
  course_id uuid NOT NULL REFERENCES courses ON DELETE CASCADE,
  card text NOT NULL,
  PRIMARY KEY (course_id, card)
);

-- Phrasal verbs, idioms and the like of the grammar guide, by the key they have there.
CREATE TABLE course_items (
  course_id uuid NOT NULL REFERENCES courses ON DELETE CASCADE,
  item text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (course_id, item)
);

-- How well each one is known, for every aprendizaje of the language. The step and dates work as in words;
-- «first» is the day it was seen for the first time, to bring only a few new ones a day.
CREATE TABLE item_reviews (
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
CREATE TABLE library_items (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('situation', 'card')),
  item text NOT NULL,
  added_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (user_id, kind, item)
);

-- The activities people publish. «content» is what was published, not the activity its author goes on changing.
CREATE TABLE market_activities (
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
-- Which one it is a copy of. Here because each table points at the other.
ALTER TABLE activities ADD COLUMN market_id uuid REFERENCES market_activities ON DELETE SET NULL;
CREATE UNIQUE INDEX activities_copy_once ON activities (user_id, market_id);

CREATE TABLE activity_reports (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  market_id uuid NOT NULL REFERENCES market_activities ON DELETE CASCADE,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, market_id)
);
-- The look of the PDF documents each person exports.
ALTER TABLE users ADD COLUMN pdf_style text NOT NULL DEFAULT 'clasico';
-- How many things of each kind one account can create. Null is the general number of the settings.
ALTER TABLE users ADD COLUMN max_lists int CHECK (max_lists >= 0);
ALTER TABLE users ADD COLUMN max_situations int CHECK (max_situations >= 0);
ALTER TABLE users ADD COLUMN max_activities int CHECK (max_activities >= 0);
ALTER TABLE users ADD COLUMN max_courses int CHECK (max_courses >= 0);

-- Notices people send to whoever develops the app. Only while it is in development: see server/src/dev-notices.ts.
CREATE TABLE dev_notices (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('bug', 'improvement', 'addition')),
  description text NOT NULL,
  page text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Groups: people who share lists of phrases, situations and activities without publishing them.
CREATE TABLE groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  name text NOT NULL,
  -- Only the normal ones can be created for now.
  kind text NOT NULL CHECK (kind IN ('normal', 'teaching', 'ranking')),
  language text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  -- When something was last shared or taken out, or somebody joined or left.
  changed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX groups_owner ON groups (owner_id);

-- Who is in each group, whoever made it too.
CREATE TABLE group_members (
  group_id uuid NOT NULL REFERENCES groups ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  -- When this person last looked at it.
  seen_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX group_members_user ON group_members (user_id);

-- Invitations not answered yet, by email: who has no account finds them when it is made, and whoever invites
-- cannot tell which emails have one.
CREATE TABLE group_invites (
  group_id uuid NOT NULL REFERENCES groups ON DELETE CASCADE,
  email text NOT NULL,
  invited_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (group_id, email)
);
CREATE INDEX group_invites_email ON group_invites (email);

-- What has been put in a group: a list of phrases or situation, or an activity.
CREATE TABLE group_items (
  id bigserial PRIMARY KEY,
  group_id uuid NOT NULL REFERENCES groups ON DELETE CASCADE,
  book_id uuid REFERENCES books ON DELETE CASCADE,
  activity_id uuid REFERENCES activities ON DELETE CASCADE,
  added_by uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((book_id IS NULL) <> (activity_id IS NULL)),
  UNIQUE (group_id, book_id),
  UNIQUE (group_id, activity_id)
);
CREATE INDEX group_items_book ON group_items (book_id);
CREATE INDEX group_items_activity ON group_items (activity_id);

-- The study guide of an aprendizaje or of a group: from which day to which, and what is planned on each one. How
-- long each thing takes is not kept: it comes from what it has now and the speed of the person. In a group each
-- person has their own progress.
CREATE TABLE study_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid UNIQUE REFERENCES courses ON DELETE CASCADE,
  starts date NOT NULL,
  ends date NOT NULL,
  group_id uuid UNIQUE REFERENCES groups ON DELETE CASCADE,
  CHECK (ends >= starts),
  CONSTRAINT study_plans_of_one CHECK ((course_id IS NULL) <> (group_id IS NULL))
);

-- One bar of the calendar: which part of a list, situation, activity or ficha is done on a day, and at what time.
CREATE TABLE study_tasks (
  id bigserial PRIMARY KEY,
  plan_id uuid NOT NULL REFERENCES study_plans ON DELETE CASCADE,
  day date NOT NULL,
  -- Minutes since midnight.
  minute int NOT NULL CHECK (minute >= 0 AND minute < 1440),
  kind text NOT NULL CHECK (kind IN ('book', 'activity', 'card')),
  item text NOT NULL,
  from_percent int NOT NULL CHECK (from_percent >= 0),
  to_percent int NOT NULL CHECK (to_percent <= 100),
  CHECK (to_percent > from_percent)
);
CREATE INDEX study_tasks_plan ON study_tasks (plan_id, day);

-- Whether somebody can use something because it is in one of their groups.
CREATE FUNCTION shared_book(reader uuid, book uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM group_items i JOIN group_members m ON m.group_id = i.group_id
    JOIN users a ON a.id = i.added_by AND a.blocked_at IS NULL
    WHERE i.book_id = book AND m.user_id = reader)
$$;
CREATE FUNCTION shared_activity(reader uuid, activity uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM group_items i JOIN group_members m ON m.group_id = i.group_id
    JOIN users a ON a.id = i.added_by AND a.blocked_at IS NULL
    WHERE i.activity_id = activity AND m.user_id = reader)
$$;

CREATE FUNCTION group_has_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE groups SET changed_at = clock_timestamp() WHERE id = OLD.group_id;
  RETURN NULL;
END
$$;
CREATE TRIGGER group_items_gone AFTER DELETE ON group_items FOR EACH ROW EXECUTE FUNCTION group_has_changed();
CREATE TRIGGER group_members_gone AFTER DELETE ON group_members FOR EACH ROW EXECUTE FUNCTION group_has_changed();
