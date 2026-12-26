-- Migration of the data: npm run migrar:datos, which asks first. Leaves every account as if it had just been
-- made. It is run by hand, and cannot be undone without a backup.
-- The tables that hang from these ones are emptied with them.

-- What was practised.
DELETE FROM practice_runs;
DELETE FROM page_listens;
DELETE FROM ear_results;
DELETE FROM conversation_results;
DELETE FROM phrase_reviews;
DELETE FROM practice_days;

-- «Mi cuaderno».
DELETE FROM favorites;
DELETE FROM phrase_notes;
DELETE FROM grammar_notes;
DELETE FROM note_sections;
DELETE FROM words;

-- Aprendizajes, and what each person had in their Biblioteca.
DELETE FROM courses;
DELETE FROM learnings;
DELETE FROM library_items;
DELETE FROM imports;

-- Activities, their own or added, and those published.
DELETE FROM activity_reports;
DELETE FROM market_activities;
DELETE FROM activities;

-- Books, their own or added, and those published. The ones without an owner are the situations that come with the app.
DELETE FROM market_reports;
DELETE FROM market_reviews;
DELETE FROM market_books;
DELETE FROM books WHERE owner_id IS NOT NULL;

-- Nobody can use the app without a pair of languages: the one they had, empty, as in a new account.
INSERT INTO learnings (user_id, base_language, target_language) SELECT id, speak_language, learn_language FROM users;
UPDATE users u SET learning_id = l.id FROM learnings l WHERE l.user_id = u.id;
