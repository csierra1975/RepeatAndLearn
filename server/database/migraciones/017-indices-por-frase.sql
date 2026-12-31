-- Deleting a phrase looks for what refers to it: without these, it reads each whole table for every phrase deleted.
CREATE INDEX phrase_results_phrase ON phrase_results (phrase_id);
CREATE INDEX phrase_reviews_phrase ON phrase_reviews (phrase_id);
CREATE INDEX ear_results_phrase ON ear_results (phrase_id);
CREATE INDEX favorites_phrase ON favorites (phrase_id);
CREATE INDEX phrase_notes_phrase ON phrase_notes (phrase_id);
CREATE INDEX words_phrase ON words (phrase_id);
