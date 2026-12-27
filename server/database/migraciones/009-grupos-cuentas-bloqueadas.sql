-- What a blocked account put in a group stops being usable by the others while it is blocked.
CREATE OR REPLACE FUNCTION shared_book(reader uuid, book uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM group_items i JOIN group_members m ON m.group_id = i.group_id
    JOIN users a ON a.id = i.added_by AND a.blocked_at IS NULL
    WHERE i.book_id = book AND m.user_id = reader)
$$;
CREATE OR REPLACE FUNCTION shared_activity(reader uuid, activity uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM group_items i JOIN group_members m ON m.group_id = i.group_id
    JOIN users a ON a.id = i.added_by AND a.blocked_at IS NULL
    WHERE i.activity_id = activity AND m.user_id = reader)
$$;
