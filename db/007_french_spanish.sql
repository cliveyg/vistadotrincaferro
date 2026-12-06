-- French and Spanish: unit names and URL paths, gallery titles, photo descriptions, page text.

ALTER TABLE units
  ADD COLUMN IF NOT EXISTS name_fr TEXT,
  ADD COLUMN IF NOT EXISTS name_es TEXT,
  ADD COLUMN IF NOT EXISTS url_path_fr TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS url_path_es TEXT UNIQUE;

UPDATE units SET name_fr = 'Vista do Trinca Ferro', name_es = 'Vista do Trinca Ferro',
                 url_path_fr = 'vistadotrincaferro', url_path_es = 'vistadotrincaferro'
  WHERE url_path = 'vistadotrincaferro';
UPDATE units SET name_fr = 'Maison Toucan', name_es = 'Casa Tucán',
                 url_path_fr = 'maison-toucan', url_path_es = 'casa-tucan'
  WHERE url_path = 'casa-tucano';
UPDATE units SET name_fr = 'Chalet Sept Couleurs', name_es = 'Cabaña Siete Colores',
                 url_path_fr = 'chalets/sete-cores', url_path_es = 'cabanas/sete-cores'
  WHERE url_path = 'chales/sete-cores';
UPDATE units SET name_fr = 'Chalet Beija-Flor', name_es = 'Cabaña Beija-Flor',
                 url_path_fr = 'chalets/beija-flor', url_path_es = 'cabanas/beija-flor'
  WHERE url_path = 'chales/beija-flor';

ALTER TABLE units
  ALTER COLUMN name_fr SET NOT NULL,
  ALTER COLUMN name_es SET NOT NULL,
  ALTER COLUMN url_path_fr SET NOT NULL,
  ALTER COLUMN url_path_es SET NOT NULL;

ALTER TABLE galleries
  ADD COLUMN IF NOT EXISTS title_fr TEXT,
  ADD COLUMN IF NOT EXISTS title_es TEXT;

UPDATE galleries SET title_fr = 'Espaces extérieurs', title_es = 'Exteriores' WHERE slug = 'area-externa';
UPDATE galleries SET title_fr = 'Vista do Trinca Ferro', title_es = 'Vista do Trinca Ferro' WHERE slug = 'vista-do-trinca-ferro';
UPDATE galleries SET title_fr = 'Maison Toucan', title_es = 'Casa Tucán' WHERE slug = 'casa-tucano';
UPDATE galleries SET title_fr = 'Chalet Sept Couleurs', title_es = 'Cabaña Siete Colores' WHERE slug = 'sete-cores';
UPDATE galleries SET title_fr = 'Chalet Beija-Flor', title_es = 'Cabaña Beija-Flor' WHERE slug = 'beija-flor';

ALTER TABLE galleries
  ALTER COLUMN title_fr SET NOT NULL,
  ALTER COLUMN title_es SET NOT NULL;

ALTER TABLE photos
  ADD COLUMN IF NOT EXISTS alt_fr TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS alt_es TEXT NOT NULL DEFAULT '';

ALTER TABLE page_content DROP CONSTRAINT IF EXISTS page_content_lang_check;
ALTER TABLE page_content ADD CONSTRAINT page_content_lang_check CHECK (lang IN ('pt', 'en', 'fr', 'es'));
