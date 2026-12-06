-- Applied automatically the first time the Postgres container starts.
-- For changes later, add a new numbered file and apply it manually.

CREATE TABLE IF NOT EXISTS staff_users (
  id             SERIAL PRIMARY KEY,
  email          TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL,
  password_hash  TEXT,
  totp_secret    TEXT,
  mfa_enabled    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One-time invite links created by `npm run invite`. Only a SHA-256 hash of the token is stored.
CREATE TABLE IF NOT EXISTS staff_invites (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
