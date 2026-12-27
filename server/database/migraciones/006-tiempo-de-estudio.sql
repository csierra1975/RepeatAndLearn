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

-- What can be recovered from before: the practices with voice correction that were finished. A practice
-- left open counts 30 seconds a phrase at most. The day is that of Spain: the person's zone was not kept.
INSERT INTO study_time (user_id, day, lang, kind, item, seconds)
SELECT r.user_id, (r.started_at AT TIME ZONE 'Europe/Madrid')::date, coalesce(l.target_language, r.learn), 'hablar',
  coalesce(r.book_id::text, ''),
  round(sum(least(greatest(extract(epoch FROM r.finished_at - r.started_at), 0), coalesce(r.total, 1) * 30)))::int
FROM practice_runs r
LEFT JOIN learnings l ON l.user_id = r.user_id
  AND least(l.base_language, l.target_language) = least(r.speak, r.learn)
  AND greatest(l.base_language, l.target_language) = greatest(r.speak, r.learn)
WHERE r.finished_at IS NOT NULL
GROUP BY 1, 2, 3, 5;
