-- The home page slideshow is a gallery. Add or reorder its photos in admin under Galleries.
INSERT INTO galleries (slug, unit_id, title_pt, title_en, title_fr, title_es, sort_order) VALUES
  ('slideshow', NULL, 'Slideshow da página inicial', 'Home slideshow', 'Diaporama de la page d’accueil', 'Presentación de inicio', 99)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO gallery_photos (gallery_id, photo_id, position)
SELECT g.id, p.id, x.pos FROM (VALUES
  ('/placeholders/hero-sea.svg', 0),
  ('/placeholders/hero-hills.svg', 1),
  ('/placeholders/hero-beach.svg', 2)
) AS x(src, pos)
JOIN galleries g ON g.slug = 'slideshow'
JOIN photos p ON p.src = x.src
ON CONFLICT DO NOTHING;
