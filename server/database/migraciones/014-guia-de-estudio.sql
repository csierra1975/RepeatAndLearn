-- The study guide of an aprendizaje: from which day to which, and what is planned on each one. How long each
-- thing takes is not kept: it comes from what it has now and the speed of the person.
CREATE TABLE study_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL UNIQUE REFERENCES courses ON DELETE CASCADE,
  starts date NOT NULL,
  ends date NOT NULL,
  CHECK (ends >= starts)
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
