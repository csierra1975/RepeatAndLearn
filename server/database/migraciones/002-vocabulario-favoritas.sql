-- Words of the vocabulary can be marked as favourites.
ALTER TABLE words ADD COLUMN favorite boolean NOT NULL DEFAULT false;
