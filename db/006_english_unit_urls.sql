-- English URL paths for each unit. Portuguese stays in url_path.
ALTER TABLE units ADD COLUMN IF NOT EXISTS url_path_en TEXT UNIQUE;

UPDATE units SET url_path_en = 'vistadotrincaferro' WHERE url_path = 'vistadotrincaferro';
UPDATE units SET url_path_en = 'toucan-house' WHERE url_path = 'casa-tucano';
UPDATE units SET url_path_en = 'chalets/sete-cores' WHERE url_path = 'chales/sete-cores';
UPDATE units SET url_path_en = 'chalets/beija-flor' WHERE url_path = 'chales/beija-flor';

ALTER TABLE units ALTER COLUMN url_path_en SET NOT NULL;
