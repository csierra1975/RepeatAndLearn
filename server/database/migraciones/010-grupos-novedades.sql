-- To tell each person which of their groups have changed since they last looked.
ALTER TABLE groups ADD COLUMN changed_at timestamptz NOT NULL DEFAULT clock_timestamp();
ALTER TABLE group_members ADD COLUMN seen_at timestamptz NOT NULL DEFAULT clock_timestamp();
