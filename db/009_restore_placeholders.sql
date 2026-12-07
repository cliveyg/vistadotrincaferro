-- Restores placeholder photos, the seeded galleries and the home slideshow on an existing database.
-- Uses the current schema (all four languages) and skips anything already present, so it is safe to re-run.

INSERT INTO photos (src, alt_pt, alt_en, alt_fr, alt_es, licence, attribution) VALUES
  ('/placeholders/property.svg', 'Imagem ilustrativa da propriedade', 'Illustrative image of the property', 'Image illustrative de la propriété', 'Imagen ilustrativa de la propiedad', 'Placeholder', 'Placeholder artwork'),
  ('/placeholders/room-1.svg', 'Imagem ilustrativa da Casa Tucano', 'Illustrative image of Toucan House', 'Image illustrative de la Maison Toucan', 'Imagen ilustrativa de Casa Tucán', 'Placeholder', 'Placeholder artwork'),
  ('/placeholders/room-2.svg', 'Imagem ilustrativa do Chalé Sete Cores', 'Illustrative image of Sete Cores Chalet', 'Image illustrative du Chalet Sept Couleurs', 'Imagen ilustrativa de la Cabaña Siete Colores', 'Placeholder', 'Placeholder artwork'),
  ('/placeholders/room-3.svg', 'Imagem ilustrativa do Chalé Beija-Flor', 'Illustrative image of Beija-Flor Chalet', 'Image illustrative du Chalet Beija-Flor', 'Imagen ilustrativa de la Cabaña Beija-Flor', 'Placeholder', 'Placeholder artwork'),
  ('/placeholders/hero-sea.svg', 'Imagem ilustrativa do mar', 'Illustrative image of the sea', 'Image illustrative de la mer', 'Imagen ilustrativa del mar', 'Placeholder', 'Placeholder artwork'),
  ('/placeholders/hero-hills.svg', 'Imagem ilustrativa das montanhas', 'Illustrative image of the hills', 'Image illustrative des collines', 'Imagen ilustrativa de las colinas', 'Placeholder', 'Placeholder artwork'),
  ('/placeholders/hero-beach.svg', 'Imagem ilustrativa da praia', 'Illustrative image of the beach', 'Image illustrative de la plage', 'Imagen ilustrativa de la playa', 'Placeholder', 'Placeholder artwork')
ON CONFLICT (src) DO NOTHING;

INSERT INTO galleries (slug, unit_id, title_pt, title_en, title_fr, title_es, sort_order) VALUES
  ('area-externa', NULL, 'Área externa', 'Grounds', 'Espaces extérieurs', 'Exteriores', 0),
  ('vista-do-trinca-ferro', (SELECT id FROM units WHERE url_path = 'vistadotrincaferro'), 'Vista do Trinca Ferro', 'Vista do Trinca Ferro', 'Vista do Trinca Ferro', 'Vista do Trinca Ferro', 1),
  ('casa-tucano', (SELECT id FROM units WHERE url_path = 'casa-tucano'), 'Casa Tucano', 'Toucan House', 'Maison Toucan', 'Casa Tucán', 2),
  ('sete-cores', (SELECT id FROM units WHERE url_path = 'chales/sete-cores'), 'Chalé Sete Cores', 'Sete Cores Chalet', 'Chalet Sept Couleurs', 'Cabaña Siete Colores', 3),
  ('beija-flor', (SELECT id FROM units WHERE url_path = 'chales/beija-flor'), 'Chalé Beija-Flor', 'Beija-Flor Chalet', 'Chalet Beija-Flor', 'Cabaña Beija-Flor', 4),
  ('slideshow', NULL, 'Slideshow da página inicial', 'Home slideshow', 'Diaporama de la page d’accueil', 'Presentación de inicio', 99)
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
  ('beija-flor', '/placeholders/hero-beach.svg', 1),
  ('slideshow', '/placeholders/hero-sea.svg', 0),
  ('slideshow', '/placeholders/hero-hills.svg', 1),
  ('slideshow', '/placeholders/hero-beach.svg', 2)
) AS x(slug, src, pos)
JOIN galleries g ON g.slug = x.slug
JOIN photos p ON p.src = x.src
ON CONFLICT DO NOTHING;
