-- Each time an activity or a ficha is gone through whole is kept with its date: the study guide counts them.

-- A mark says whether it is already part of a pass. Those from before have no date, so they make none.
ALTER TABLE activity_marks ADD COLUMN counted boolean NOT NULL DEFAULT false;
UPDATE activity_marks SET counted = true;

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

CREATE TABLE card_passes (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  card text NOT NULL,
  lang text NOT NULL,
  done_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX card_passes_user ON card_passes (user_id, card, lang);
