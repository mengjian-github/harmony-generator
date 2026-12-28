-- The contact handler (backend/api.mjs) stores the sender's name; the table
-- from 0001_init.sql has no such column, which made POST /api/_site/contact
-- fail. Add it.
ALTER TABLE shipsite_contact_messages ADD COLUMN name TEXT;
