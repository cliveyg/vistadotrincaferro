-- Phone-sized copy of each uploaded photo, served on mobile. Null for photos uploaded before this change.
ALTER TABLE photos ADD COLUMN IF NOT EXISTS src_mobile TEXT;
