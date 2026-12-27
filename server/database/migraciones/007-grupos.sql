-- Groups: people who share lists of phrases, situations and activities without publishing them.
CREATE TABLE groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  name text NOT NULL,
  -- Only the normal ones can be created for now.
  kind text NOT NULL CHECK (kind IN ('normal', 'teaching', 'ranking')),
  language text NOT NULL,
  picture text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX groups_owner ON groups (owner_id);

-- Who is in each group, whoever made it too.
CREATE TABLE group_members (
  group_id uuid NOT NULL REFERENCES groups ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT clock_timestamp(),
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

-- Whether somebody can use something because it is in one of their groups.
CREATE FUNCTION shared_book(reader uuid, book uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM group_items i JOIN group_members m ON m.group_id = i.group_id
    WHERE i.book_id = book AND m.user_id = reader)
$$;
CREATE FUNCTION shared_activity(reader uuid, activity uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM group_items i JOIN group_members m ON m.group_id = i.group_id
    WHERE i.activity_id = activity AND m.user_id = reader)
$$;

-- The marks of an activity are of each person who does it, not only of whose it is.
ALTER TABLE activity_marks ADD COLUMN user_id uuid REFERENCES users ON DELETE CASCADE;
UPDATE activity_marks m SET user_id = a.user_id FROM activities a WHERE a.id = m.activity_id;
ALTER TABLE activity_marks ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE activity_marks DROP CONSTRAINT activity_marks_pkey;
ALTER TABLE activity_marks ADD PRIMARY KEY (activity_id, user_id, exercise);
