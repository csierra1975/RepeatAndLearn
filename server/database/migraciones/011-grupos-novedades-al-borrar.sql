-- A group also changes when something or somebody goes from it because a list, an activity or an account is
-- deleted, which takes their rows with it.
CREATE FUNCTION group_has_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE groups SET changed_at = clock_timestamp() WHERE id = OLD.group_id;
  RETURN NULL;
END
$$;
CREATE TRIGGER group_items_gone AFTER DELETE ON group_items FOR EACH ROW EXECUTE FUNCTION group_has_changed();
CREATE TRIGGER group_members_gone AFTER DELETE ON group_members FOR EACH ROW EXECUTE FUNCTION group_has_changed();
