-- A study guide belongs to an aprendizaje or to a group. In a group each person has their own progress.
ALTER TABLE study_plans ALTER COLUMN course_id DROP NOT NULL;
ALTER TABLE study_plans ADD COLUMN group_id uuid UNIQUE REFERENCES groups ON DELETE CASCADE;
ALTER TABLE study_plans ADD CONSTRAINT study_plans_of_one CHECK ((course_id IS NULL) <> (group_id IS NULL));
