-- How many things of each kind one account can create. Null is the general number of the settings.
ALTER TABLE users ADD COLUMN max_lists int CHECK (max_lists >= 0);
ALTER TABLE users ADD COLUMN max_situations int CHECK (max_situations >= 0);
ALTER TABLE users ADD COLUMN max_activities int CHECK (max_activities >= 0);
ALTER TABLE users ADD COLUMN max_courses int CHECK (max_courses >= 0);
