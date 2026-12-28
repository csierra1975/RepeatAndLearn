-- One email a day, to who asks for it, when their study guide has something for that day and it is not done.
ALTER TABLE users ADD COLUMN guide_reminder boolean NOT NULL DEFAULT false;
-- Where the person is, to know which day and hour it is for them.
ALTER TABLE users ADD COLUMN time_zone text;
-- The last day the reminder was sent.
ALTER TABLE users ADD COLUMN guide_reminded date;
