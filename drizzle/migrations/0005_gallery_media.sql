-- Gallery content and video metadata. Additive migration; no existing tables or
-- customer records are modified. Restore a staging copy and verify a recoverable
-- production backup before applying this migration to production.

BEGIN;

CREATE TABLE IF NOT EXISTS gallery_media (
  id varchar(80) PRIMARY KEY,
  media_type varchar(10) NOT NULL DEFAULT 'image',
  media_url text NOT NULL,
  thumbnail_url text,
  category varchar(80) NOT NULL,
  title varchar(160) NOT NULL,
  description varchar(500) NOT NULL DEFAULT '',
  alt varchar(255) NOT NULL DEFAULT '',
  featured boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  shape varchar(12) NOT NULL DEFAULT 'portrait',
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now(),
  CONSTRAINT gallery_media_type_check CHECK (media_type IN ('image', 'video')),
  CONSTRAINT gallery_media_shape_check CHECK (shape IN ('portrait', 'landscape', 'square'))
);

CREATE INDEX IF NOT EXISTS gallery_media_display_order_idx
  ON gallery_media (display_order, created_at);

INSERT INTO gallery_media
  (id, media_type, media_url, category, title, description, alt, featured, display_order, shape)
VALUES
  ('soft-morning', 'image', '/images/home-editorial.webp', 'Lifestyle & Inspiration', 'A softer kind of morning', 'An invitation to slow down and make space for yourself.', 'Soft, warm-toned ShantyMac Pleasures lifestyle editorial', true, 1, 'landscape'),
  ('quiet-ritual', 'image', '/images/discover-still-life.png', 'Wellness & Self-Care', 'The quiet ritual', 'Thoughtful details for a personal moment of care.', 'An intimate wellness still life arranged with care', true, 2, 'portrait'),
  ('lavender-light', 'image', '/images/landing-hero-lavender-satin.png', 'Lingerie & Fashion', 'Lavender in the light', 'A study in softness, texture, and self-expression.', 'Lavender satin in a softly lit editorial scene', true, 3, 'portrait'),
  ('considered-details', 'image', '/images/shop-editorial.webp', 'Intimate Essentials', 'Considered details', 'Intimate essentials, selected with confidence in mind.', 'ShantyMac Pleasures intimate essentials editorial', true, 4, 'landscape'),
  ('brand-story', 'image', '/images/about.jpeg', 'Behind the Brand', 'A story from Montego Bay', 'The spirit and point of view behind ShantyMac Pleasures.', 'ShantyMac Pleasures brand story photography from Jamaica', true, 5, 'portrait'),
  ('evening-glow', 'image', '/images/landing-hero.png', 'Lifestyle & Inspiration', 'An evening to yourself', 'Make room for the moments that are entirely your own.', 'Warm, intimate ShantyMac Pleasures lifestyle campaign', true, 6, 'square'),
  ('satin-hour', 'image', '/images/bg1.jpg', 'Lingerie & Fashion', 'The satin hour', 'An editorial celebration of comfort and confidence.', 'Tasteful lingerie editorial in a softly styled bedroom', false, 7, 'landscape'),
  ('in-good-company', 'image', '/images/shop-hero.png', 'Intimate Essentials', 'In good company', 'A considered view of the collection and its details.', 'ShantyMac Pleasures collection in a refined editorial setting', false, 8, 'portrait')
ON CONFLICT (id) DO NOTHING;

COMMIT;
