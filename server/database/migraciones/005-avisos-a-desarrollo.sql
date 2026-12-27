-- Notices people send to whoever develops the app. Only while it is in development: see server/src/dev-notices.ts.
CREATE TABLE dev_notices (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('bug', 'improvement', 'addition')),
  description text NOT NULL,
  page text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
