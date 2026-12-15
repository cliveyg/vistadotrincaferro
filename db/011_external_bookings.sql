-- Booked days from the calendar CSV are stored as one-night bookings with source 'external'.
-- Apply manually on an existing volume.

-- At most one external booking per unit and check-in day, so re-importing a file does not duplicate rows.
CREATE UNIQUE INDEX IF NOT EXISTS bookings_external_day
  ON bookings (unit_id, check_in) WHERE source = 'external';

-- Holds an uploaded CSV while staff confirm a change that frees booked dates.
CREATE TABLE IF NOT EXISTS calendar_import_pending (
  token       TEXT PRIMARY KEY,
  csv         TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
