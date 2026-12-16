-- Managed product categories and category editorial content.
-- Existing product category labels are copied into the new table before the
-- foreign key is added, so current catalog assignments remain intact.

BEGIN;

CREATE TABLE IF NOT EXISTS product_categories (
  name varchar(255) PRIMARY KEY,
  description varchar(1000) NOT NULL DEFAULT '',
  image text NOT NULL DEFAULT '',
  banner_title varchar(160) NOT NULL DEFAULT '',
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

INSERT INTO product_categories (name, display_order)
SELECT category, row_number() OVER (ORDER BY category)::integer
FROM (SELECT DISTINCT category FROM products WHERE category IS NOT NULL) existing_categories
ON CONFLICT (name) DO NOTHING;

CREATE INDEX IF NOT EXISTS product_categories_display_order_idx
  ON product_categories (display_order, name);

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'products_category_product_categories_name_fk'
      AND conrelid = 'products'::regclass
  ) THEN
    ALTER TABLE products
      ADD CONSTRAINT products_category_product_categories_name_fk
      FOREIGN KEY (category) REFERENCES product_categories(name)
      ON UPDATE CASCADE ON DELETE RESTRICT;
  END IF;
END $$;

COMMIT;
