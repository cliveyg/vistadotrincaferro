-- Units: the whole property (kind 'property') and the rooms (kind 'room').
-- Applied automatically on an empty Postgres volume; on an existing volume apply manually.

CREATE TABLE IF NOT EXISTS units (
  id                SERIAL PRIMARY KEY,
  url_path          TEXT NOT NULL UNIQUE,
  kind              TEXT NOT NULL CHECK (kind IN ('property', 'room')),
  name_pt           TEXT NOT NULL,
  name_en           TEXT NOT NULL,
  base_price_cents  INTEGER CHECK (base_price_cents IS NULL OR base_price_cents >= 0),
  sort_order        INTEGER NOT NULL DEFAULT 0
);

-- Per-date rows. A date is bookable only when is_open is true and price_cents is set; a missing row or NULL price means unavailable.
CREATE TABLE IF NOT EXISTS calendar_days (
  unit_id      INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  day          DATE NOT NULL,
  is_open      BOOLEAN NOT NULL DEFAULT TRUE,
  price_cents  INTEGER CHECK (price_cents IS NULL OR price_cents >= 0),
  PRIMARY KEY (unit_id, day)
);

-- A booking covers nights from check_in up to, but not including, check_out.
CREATE TABLE IF NOT EXISTS bookings (
  id                  SERIAL PRIMARY KEY,
  unit_id             INTEGER NOT NULL REFERENCES units(id),
  check_in            DATE NOT NULL,
  check_out           DATE NOT NULL,
  status              TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  source              TEXT NOT NULL DEFAULT 'direct',
  guest_name          TEXT,
  guest_email         TEXT,
  amount_cents        INTEGER,
  stripe_session_id   TEXT UNIQUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (check_out > check_in)
);
CREATE INDEX IF NOT EXISTS bookings_unit_dates ON bookings (unit_id, check_in, check_out);

INSERT INTO units (url_path, kind, name_pt, name_en, sort_order) VALUES
  ('vistadotrincaferro', 'property', 'vistadotrincaferro', 'vistadotrincaferro', 0),
  ('casa-tucano', 'room', 'Casa Tucano', 'Casa Tucano', 1),
  ('chales/sete-cores', 'room', 'Chalé Sete Cores', 'Sete Cores Chalet', 2),
  ('chales/beija-flor', 'room', 'Chalé Beija-Flor', 'Beija-Flor Chalet', 3)
ON CONFLICT (url_path) DO NOTHING;
