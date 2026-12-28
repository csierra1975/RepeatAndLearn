-- Each phrase keeps about how many seconds it takes to say it, from its letters: some 15 a second, and never
-- less than one second. The database works it out when the phrase is written or changed, and here for those
-- there are already.
CREATE FUNCTION phrase_seconds(said text) RETURNS real LANGUAGE sql IMMUTABLE AS $$
  SELECT round(greatest(1, length(said) / 15.0), 1)::real
$$;
ALTER TABLE phrase_texts ADD COLUMN seconds real NOT NULL GENERATED ALWAYS AS (phrase_seconds(content)) STORED;
