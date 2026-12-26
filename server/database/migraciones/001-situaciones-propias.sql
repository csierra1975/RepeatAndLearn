-- Situations people make: a list marked as a situation.
ALTER TABLE books ADD COLUMN as_situation boolean NOT NULL DEFAULT false;
