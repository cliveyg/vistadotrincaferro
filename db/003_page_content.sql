-- Editable page text. scope is 'home' or 'unit-<id>'. field is 'headline' or 'intro'.
-- Missing rows fall back to the defaults in src/lib/content.ts.

CREATE TABLE IF NOT EXISTS page_content (
  scope       TEXT NOT NULL,
  field       TEXT NOT NULL CHECK (field IN ('headline', 'intro')),
  lang        TEXT NOT NULL CHECK (lang IN ('pt', 'en')),
  value       TEXT NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (scope, field, lang)
);
