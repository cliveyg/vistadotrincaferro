-- Galleries and photos. A photo can belong to many galleries (gallery_photos).
-- Galleries with unit_id NULL are shared areas such as the grounds.

CREATE TABLE IF NOT EXISTS galleries (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  unit_id     INTEGER REFERENCES units(id) ON DELETE SET NULL,
  title_pt    TEXT NOT NULL,
  title_en    TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- src is either /media/<name> for uploads, or /placeholders/<file> for built-in artwork.
CREATE TABLE IF NOT EXISTS photos (
  id           SERIAL PRIMARY KEY,
  src          TEXT NOT NULL UNIQUE,
  alt_pt       TEXT NOT NULL DEFAULT '',
  alt_en       TEXT NOT NULL DEFAULT '',
  width        INTEGER,
  height       INTEGER,
  licence      TEXT,
  attribution  TEXT,
  source_url   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gallery_photos (
  gallery_id  INTEGER NOT NULL REFERENCES galleries(id) ON DELETE CASCADE,
  photo_id    INTEGER NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  position    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (gallery_id, photo_id)
);

INSERT INTO photos (src, alt_pt, alt_en, licence, attribution) VALUES
  ('/placeholders/property.svg', 'Imagem ilustrativa da propriedade', 'Illustrative image of the property', 'Placeholder', 'Placeholder artwork'),
  ('/placeholders/room-1.svg', 'Imagem ilustrativa da Casa Tucano', 'Illustrative image of Toucan House', 'Placeholder', 'Placeholder artwork'),
  ('/placeholders/room-2.svg', 'Imagem ilustrativa do Chalé Sete Cores', 'Illustrative image of Sete Cores Chalet', 'Placeholder', 'Placeholder artwork'),
  ('/placeholders/room-3.svg', 'Imagem ilustrativa do Chalé Beija-Flor', 'Illustrative image of Beija-Flor Chalet', 'Placeholder', 'Placeholder artwork'),
  ('/placeholders/hero-sea.svg', 'Imagem ilustrativa do mar', 'Illustrative image of the sea', 'Placeholder', 'Placeholder artwork'),
  ('/placeholders/hero-hills.svg', 'Imagem ilustrativa das montanhas', 'Illustrative image of the hills', 'Placeholder', 'Placeholder artwork'),
  ('/placeholders/hero-beach.svg', 'Imagem ilustrativa da praia', 'Illustrative image of the beach', 'Placeholder', 'Placeholder artwork')
ON CONFLICT (src) DO NOTHING;

INSERT INTO galleries (slug, unit_id, title_pt, title_en, sort_order) VALUES
  ('area-externa', NULL, 'Área externa', 'Grounds', 0),
  ('vista-do-trinca-ferro', (SELECT id FROM units WHERE url_path = 'vistadotrincaferro'), 'Vista do Trinca Ferro', 'Vista do Trinca Ferro', 1),
  ('casa-tucano', (SELECT id FROM units WHERE url_path = 'casa-tucano'), 'Casa Tucano', 'Toucan House', 2),
  ('sete-cores', (SELECT id FROM units WHERE url_path = 'chales/sete-cores'), 'Chalé Sete Cores', 'Sete Cores Chalet', 3),
  ('beija-flor', (SELECT id FROM units WHERE url_path = 'chales/beija-flor'), 'Chalé Beija-Flor', 'Beija-Flor Chalet', 4)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO gallery_photos (gallery_id, photo_id, position)
SELECT g.id, p.id, x.pos FROM (VALUES
  ('area-externa', '/placeholders/hero-sea.svg', 0),
  ('area-externa', '/placeholders/hero-hills.svg', 1),
  ('area-externa', '/placeholders/hero-beach.svg', 2),
  ('area-externa', '/placeholders/property.svg', 3),
  ('vista-do-trinca-ferro', '/placeholders/property.svg', 0),
  ('vista-do-trinca-ferro', '/placeholders/hero-hills.svg', 1),
  ('casa-tucano', '/placeholders/room-1.svg', 0),
  ('sete-cores', '/placeholders/room-2.svg', 0),
  ('beija-flor', '/placeholders/room-3.svg', 0),
  ('beija-flor', '/placeholders/hero-beach.svg', 1)
) AS x(slug, src, pos)
JOIN galleries g ON g.slug = x.slug
JOIN photos p ON p.src = x.src
ON CONFLICT DO NOTHING;
