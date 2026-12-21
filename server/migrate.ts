/**
 * Applies incremental schema changes directly via @neondatabase/serverless.
 * Run with: npx tsx server/migrate.ts
 */
import { config } from "dotenv";
config({ path: [".env.local", ".env"] });
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL!);

async function main() {
  console.log("Applying schema migrations…");

  // 0002 – password_reset_tokens (idempotent)
  await sql`
    CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
      "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
      "user_id" integer NOT NULL,
      "token_hash" varchar(128) NOT NULL,
      "expires_at" timestamp NOT NULL,
      "used_at" timestamp,
      "created_at" timestamp DEFAULT now(),
      CONSTRAINT "password_reset_tokens_token_hash_unique" UNIQUE("token_hash")
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS "password_reset_tokens_user_id_idx" ON "password_reset_tokens" ("user_id")`;
  await sql`CREATE INDEX IF NOT EXISTS "password_reset_tokens_expires_at_idx" ON "password_reset_tokens" ("expires_at")`;

  // 0003 – remove messages.email unique constraint
  await sql`ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_email_unique`;

  // 0004 – add image_alt to products
  await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS image_alt varchar(255)`;

  // 0005 – extend orders table
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_address varchar(500)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_city varchar(255)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_code varchar(100)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount integer NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS status varchar(50) NOT NULL DEFAULT 'pending'`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS created_at timestamp DEFAULT now()`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method varchar(30) NOT NULL DEFAULT 'manual'`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS paypal_order_id varchar(100)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS paypal_request_key varchar(80)`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS orders_paypal_request_key_unique ON orders (paypal_request_key)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS paypal_capture_id varchar(100)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS fygaro_request_key varchar(80)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS fygaro_reference varchar(40)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS fygaro_payment_reference varchar(100)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS fygaro_transaction_id varchar(100)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS fygaro_auth_code varchar(100)`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS orders_fygaro_request_key_unique ON orders (fygaro_request_key)`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS orders_fygaro_transaction_unique ON orders (fygaro_transaction_id)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status varchar(30) NOT NULL DEFAULT 'unpaid'`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_amount integer`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_currency varchar(3)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_date timestamp`;
  await sql`CREATE INDEX IF NOT EXISTS orders_paypal_order_id_idx ON orders (paypal_order_id)`;
  // rename camelCase cols to snake_case (safe no-op if already correct)
  await sql`DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='productId') THEN
      ALTER TABLE orders RENAME COLUMN "productId" TO "product_id";
    END IF;
  END $$`;
  await sql`DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='totalPrice') THEN
      ALTER TABLE orders RENAME COLUMN "totalPrice" TO "total_price";
    END IF;
  END $$`;
  await sql`DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='customerName') THEN
      ALTER TABLE orders RENAME COLUMN "customerName" TO "customer_name";
    END IF;
  END $$`;
  await sql`DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='customerEmail') THEN
      ALTER TABLE orders RENAME COLUMN "customerEmail" TO "customer_email";
    END IF;
  END $$`;

  // 0006 – coupons table
  await sql`
    CREATE TABLE IF NOT EXISTS "coupons" (
      "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
      "code" varchar(50) NOT NULL,
      "type" varchar(20) NOT NULL DEFAULT 'percent',
      "amount" integer NOT NULL,
      "min_order" integer NOT NULL DEFAULT 0,
      "max_uses" integer,
      "uses" integer NOT NULL DEFAULT 0,
      "active" boolean NOT NULL DEFAULT true,
      "expires_at" timestamp,
      "created_at" timestamp DEFAULT now(),
      CONSTRAINT "coupons_code_unique" UNIQUE("code")
    )
  `;

  // 0007 – consent-based newsletter subscriptions
  await sql`
    CREATE TABLE IF NOT EXISTS "newsletter_subscribers" (
      "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
      "email" varchar(255) NOT NULL UNIQUE,
      "consented_at" timestamp NOT NULL DEFAULT now(),
      "created_at" timestamp NOT NULL DEFAULT now(),
      "active" boolean NOT NULL DEFAULT true
    )
  `;

  // 0008 – support selectable product color variants and keep order selections.
  await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS colors text[] NOT NULL DEFAULT '{}'::text[]`;
  await sql`DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='products' AND column_name='color') THEN
      UPDATE products SET colors = CASE WHEN btrim(color) = '' THEN '{}'::text[] ELSE ARRAY(SELECT btrim(value) FROM unnest(string_to_array(color, ',')) AS color_values(value) WHERE btrim(value) <> '') END WHERE cardinality(colors) = 0;
      ALTER TABLE products DROP COLUMN color;
    END IF;
  END $$`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS product_color varchar(255) NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE products ALTER COLUMN image TYPE text`;

  // 0009 – reusable seasonal campaign records and configuration.
  await sql`CREATE TABLE IF NOT EXISTS seasonal_campaigns (
    id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    name varchar(180) NOT NULL,
    slug varchar(200) NOT NULL UNIQUE,
    description text NOT NULL DEFAULT '',
    type varchar(40) NOT NULL DEFAULT 'custom',
    notes text NOT NULL DEFAULT '',
    status varchar(20) NOT NULL DEFAULT 'draft',
    timezone varchar(80) NOT NULL DEFAULT 'America/Jamaica',
    starts_at timestamp,
    ends_at timestamp,
    config jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_by integer REFERENCES users(id) ON DELETE SET NULL,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS seasonal_campaigns_status_idx ON seasonal_campaigns (status)`;
  await sql`CREATE INDEX IF NOT EXISTS seasonal_campaigns_schedule_idx ON seasonal_campaigns (starts_at, ends_at)`;

  // Initial record is intentionally unpublished; it has no product overrides.
  await sql`INSERT INTO seasonal_campaigns (name, slug, description, type, status, timezone, config)
    VALUES ('Christmas, Wrapped in Pleasure.', 'christmas-wrapped-in-pleasure-2026', 'Give Something a Little More Personal.', 'christmas', 'draft', 'America/Jamaica',
      '{"theme":{"primary":"#641B2B","secondary":"#D6B477","accent":"#193D32","background":"#FFF9F2","text":"#241A1C"},"announcement":{"visible":true,"text":"Give Something a Little More Personal this Christmas."},"hero":{"visible":true,"heading":"Christmas, Wrapped in Pleasure.","description":"Give Something a Little More Personal.","image":"","mobileImage":"","cta":"Explore the Gift Guide","href":"/shop"},"sections":[{"key":"gift-guide","title":"The Christmas Gift Guide","description":"Thoughtful gifts for every kind of connection.","visible":true,"image":"","productIds":[],"categories":[]},{"key":"bundles","title":"Holiday Bundles","description":"Discover our Starter Kit and Couples Kit.","visible":true,"image":"","productIds":[],"categories":[]}],"footer":{"visible":true,"style":"seasonal"}}'::jsonb)
    ON CONFLICT (slug) DO NOTHING`;

  // 0010 – backoffice-managed shipping options and order shipping details.
  await sql`CREATE TABLE IF NOT EXISTS shipping_options (
    id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    name varchar(120) NOT NULL,
    description varchar(500) NOT NULL DEFAULT '',
    price integer NOT NULL DEFAULT 0,
    active boolean NOT NULL DEFAULT true,
    display_order integer NOT NULL DEFAULT 0,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`;
  // 0011 – sub-options that belong to a main shipping option.
  await sql`ALTER TABLE shipping_options ADD COLUMN IF NOT EXISTS parent_id integer`;
  await sql`DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shipping_options_parent_id_fkey') THEN
      ALTER TABLE shipping_options ADD CONSTRAINT shipping_options_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES shipping_options(id) ON DELETE CASCADE;
    END IF;
  END $$`;
  await sql`CREATE INDEX IF NOT EXISTS shipping_options_parent_id_idx ON shipping_options (parent_id)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_option_id integer`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_option_name varchar(255)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_cost integer NOT NULL DEFAULT 0`;

  // 0012 – customer phone number for checkout contact.
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_phone varchar(30)`;

  // 0013 – manageable FAQ entries.
  await sql`CREATE TABLE IF NOT EXISTS "faqs" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "question" varchar(255) NOT NULL,
    "answer" text NOT NULL,
    "display_order" integer NOT NULL DEFAULT 0,
    "active" boolean NOT NULL DEFAULT true,
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now()
  )`;

  await sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "images" text[] NOT NULL DEFAULT '{}'`;
  await sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "videos" text[] NOT NULL DEFAULT '{}'`;
  await sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "color_images" jsonb NOT NULL DEFAULT '{}'::jsonb`;

  // 0014 – manageable cookie banner settings.
  await sql`CREATE TABLE IF NOT EXISTS "cookie_banner" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "enabled" boolean NOT NULL DEFAULT true,
    "message" text NOT NULL DEFAULT 'We use cookies to keep your cart and improve your experience. You can accept or decline non-essential cookies.',
    "accept_label" varchar(40) NOT NULL DEFAULT 'Accept',
    "decline_label" varchar(40) NOT NULL DEFAULT 'Decline',
    "privacy_label" varchar(80) NOT NULL DEFAULT 'Privacy Policy',
    "privacy_url" varchar(255) NOT NULL DEFAULT '/privacy',
    "position" varchar(10) NOT NULL DEFAULT 'bottom',
    "show_decline" boolean NOT NULL DEFAULT true,
    "updated_at" timestamp NOT NULL DEFAULT now()
  )`;
  await sql`INSERT INTO cookie_banner (enabled, message, accept_label, decline_label, privacy_label, privacy_url, position, show_decline)
    SELECT true, 'We use cookies to keep your cart and improve your experience. You can accept or decline non-essential cookies.', 'Accept', 'Decline', 'Privacy Policy', '/privacy', 'bottom', true
    WHERE NOT EXISTS (SELECT 1 FROM cookie_banner)`;

  // 0015 – manageable WhatsApp contact button.
  await sql`CREATE TABLE IF NOT EXISTS "whatsapp_contact" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "enabled" boolean NOT NULL DEFAULT true,
    "phone_number" varchar(40) NOT NULL DEFAULT '',
    "message" text NOT NULL DEFAULT 'Hi, I would like to know more about your products.',
    "label" varchar(80) NOT NULL DEFAULT 'Chat with us on WhatsApp',
    "position" varchar(20) NOT NULL DEFAULT 'bottom-right',
    "updated_at" timestamp NOT NULL DEFAULT now()
  )`;
  await sql`INSERT INTO whatsapp_contact (enabled, phone_number, message, label, position)
    SELECT true, '', 'Hi, I would like to know more about your products.', 'Chat with us on WhatsApp', 'bottom-right'
    WHERE NOT EXISTS (SELECT 1 FROM whatsapp_contact)`;

  // 0016 – order shipment tracking tables.
  await sql`CREATE TABLE IF NOT EXISTS "shipments" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "order_id" integer NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
    "carrier_name" varchar(120) NOT NULL DEFAULT '',
    "tracking_number" varchar(255) NOT NULL DEFAULT '',
    "tracking_url" text NOT NULL DEFAULT '',
    "shipment_status" varchar(40) NOT NULL DEFAULT 'pending',
    "shipped_at" timestamp,
    "estimated_delivery_at" timestamp,
    "delivered_at" timestamp,
    "internal_notes" text NOT NULL DEFAULT '',
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS shipments_order_id_idx ON shipments (order_id)`;

  await sql`CREATE TABLE IF NOT EXISTS "shipment_events" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "shipment_id" integer NOT NULL REFERENCES "shipments"("id") ON DELETE CASCADE,
    "status" varchar(40) NOT NULL,
    "description" text NOT NULL DEFAULT '',
    "location" varchar(255),
    "event_source" varchar(40) NOT NULL DEFAULT 'manual',
    "visible_to_customer" boolean NOT NULL DEFAULT true,
    "created_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
    "event_timestamp" timestamp NOT NULL DEFAULT now(),
    "created_at" timestamp NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS shipment_events_shipment_id_idx ON shipment_events (shipment_id)`;

  await sql`CREATE TABLE IF NOT EXISTS "notification_records" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "order_id" integer NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
    "shipment_id" integer REFERENCES "shipments"("id") ON DELETE CASCADE,
    "notification_type" varchar(60) NOT NULL,
    "recipient_email" varchar(255) NOT NULL,
    "delivery_status" varchar(30) NOT NULL DEFAULT 'pending',
    "sent_at" timestamp,
    "created_at" timestamp NOT NULL DEFAULT now(),
    CONSTRAINT "notification_records_unique" UNIQUE ("order_id", "notification_type", "shipment_id")
  )`;

  // 0017 – customer accounts.
  await sql`CREATE TABLE IF NOT EXISTS "customers" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "first_name" varchar(120) NOT NULL DEFAULT '',
    "last_name" varchar(120) NOT NULL DEFAULT '',
    "email" varchar(255) NOT NULL UNIQUE,
    "password_hash" varchar(255) NOT NULL,
    "phone_number" varchar(40),
    "profile_image" text,
    "email_verified_at" timestamp,
    "account_status" varchar(20) NOT NULL DEFAULT 'active',
    "marketing_consent" boolean NOT NULL DEFAULT false,
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now()
  )`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_id integer REFERENCES customers(id) ON DELETE SET NULL`;
  await sql`CREATE TABLE IF NOT EXISTS "customer_addresses" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "customer_id" integer NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    "label" varchar(80) NOT NULL DEFAULT 'Home',
    "recipient_first_name" varchar(120) NOT NULL DEFAULT '',
    "recipient_last_name" varchar(120) NOT NULL DEFAULT '',
    "phone_number" varchar(40),
    "address_line_1" varchar(255) NOT NULL DEFAULT '',
    "address_line_2" varchar(255),
    "city" varchar(120) NOT NULL DEFAULT '',
    "state_or_province" varchar(120),
    "postal_code" varchar(40),
    "country" varchar(120) NOT NULL DEFAULT 'Jamaica',
    "is_default_shipping" boolean NOT NULL DEFAULT false,
    "is_default_billing" boolean NOT NULL DEFAULT false,
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS "wishlists" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "customer_id" integer NOT NULL UNIQUE REFERENCES customers(id) ON DELETE CASCADE,
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS "wishlist_items" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "wishlist_id" integer NOT NULL REFERENCES wishlists(id) ON DELETE CASCADE,
    "product_id" integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    "created_at" timestamp NOT NULL DEFAULT now(),
    CONSTRAINT "wishlist_items_unique" UNIQUE ("wishlist_id", "product_id")
  )`;
  await sql`CREATE TABLE IF NOT EXISTS "customer_preferences" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "customer_id" integer NOT NULL UNIQUE REFERENCES customers(id) ON DELETE CASCADE,
    "marketing_email_consent" boolean NOT NULL DEFAULT false,
    "updated_at" timestamp NOT NULL DEFAULT now()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS "customer_verification_tokens" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "customer_id" integer NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    "token_hash" varchar(128) NOT NULL UNIQUE,
    "expires_at" timestamp NOT NULL,
    "used_at" timestamp,
    "created_at" timestamp NOT NULL DEFAULT now()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS "customer_password_reset_tokens" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "customer_id" integer NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    "token_hash" varchar(128) NOT NULL UNIQUE,
    "expires_at" timestamp NOT NULL,
    "used_at" timestamp,
    "created_at" timestamp NOT NULL DEFAULT now()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS "customer_sessions" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "customer_id" integer NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    "token_hash" varchar(128) NOT NULL UNIQUE,
    "expires_at" timestamp NOT NULL,
    "created_at" timestamp NOT NULL DEFAULT now()
  )`;

  // 0018 – distributed rate limiting counters (shared across instances).
  await sql`CREATE TABLE IF NOT EXISTS "rate_limits" (
    "key" varchar(255) PRIMARY KEY,
    "window_start" timestamp NOT NULL DEFAULT now(),
    "count" integer NOT NULL DEFAULT 0
  )`;
  await sql`CREATE INDEX IF NOT EXISTS rate_limits_window_start_idx ON rate_limits (window_start)`;

  // 0019 – product discounts & sales management.
  await sql`CREATE TABLE IF NOT EXISTS "discounts" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "name" varchar(180) NOT NULL,
    "title" varchar(180) NOT NULL DEFAULT '',
    "description" text NOT NULL DEFAULT '',
    "badge" varchar(80) NOT NULL DEFAULT '',
    "type" varchar(30) NOT NULL DEFAULT 'percent',
    "value" integer NOT NULL DEFAULT 0,
    "code" varchar(50),
    "auto_apply" boolean NOT NULL DEFAULT true,
    "applies_to" varchar(20) NOT NULL DEFAULT 'all',
    "min_order" integer NOT NULL DEFAULT 0,
    "min_quantity" integer NOT NULL DEFAULT 0,
    "max_discount" integer,
    "max_uses" integer,
    "uses" integer NOT NULL DEFAULT 0,
    "per_customer_limit" integer,
    "stackable" boolean NOT NULL DEFAULT false,
    "priority" integer NOT NULL DEFAULT 0,
    "active" boolean NOT NULL DEFAULT true,
    "status" varchar(20) NOT NULL DEFAULT 'draft',
    "timezone" varchar(80) NOT NULL DEFAULT 'America/Jamaica',
    "starts_at" timestamp,
    "ends_at" timestamp,
    "created_by" integer REFERENCES users(id) ON DELETE SET NULL,
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now(),
    CONSTRAINT "discounts_code_unique" UNIQUE ("code")
  )`;
  await sql`CREATE INDEX IF NOT EXISTS discounts_active_idx ON discounts (active, status)`;
  await sql`CREATE INDEX IF NOT EXISTS discounts_schedule_idx ON discounts (starts_at, ends_at)`;

  await sql`CREATE TABLE IF NOT EXISTS "discount_products" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "discount_id" integer NOT NULL REFERENCES discounts(id) ON DELETE CASCADE,
    "product_id" integer REFERENCES products(id) ON DELETE CASCADE,
    "category" varchar(255),
    CONSTRAINT "discount_products_unique" UNIQUE ("discount_id", "product_id", "category")
  )`;
  await sql`CREATE INDEX IF NOT EXISTS discount_products_discount_id_idx ON discount_products (discount_id)`;
  await sql`CREATE INDEX IF NOT EXISTS discount_products_product_id_idx ON discount_products (product_id)`;

  await sql`CREATE TABLE IF NOT EXISTS "discount_redemptions" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "discount_id" integer NOT NULL REFERENCES discounts(id) ON DELETE CASCADE,
    "order_id" integer REFERENCES orders(id) ON DELETE SET NULL,
    "customer_id" integer REFERENCES customers(id) ON DELETE SET NULL,
    "customer_email" varchar(255),
    "amount" integer NOT NULL DEFAULT 0,
    "code" varchar(50),
    "created_at" timestamp NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS discount_redemptions_discount_id_idx ON discount_redemptions (discount_id)`;

  await sql`CREATE TABLE IF NOT EXISTS "order_discounts" (
    "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    "order_id" integer NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    "discount_id" integer,
    "discount_name" varchar(180) NOT NULL DEFAULT '',
    "discount_code" varchar(50),
    "original_price" integer NOT NULL DEFAULT 0,
    "discount_amount" integer NOT NULL DEFAULT 0,
    "final_price" integer NOT NULL DEFAULT 0,
    "quantity" integer NOT NULL DEFAULT 1,
    "created_at" timestamp NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS order_discounts_order_id_idx ON order_discounts (order_id)`;

  console.log("All migrations applied.");
}

main().then(() => process.exit(0)).catch((err) => { console.error(err); process.exit(1); });

