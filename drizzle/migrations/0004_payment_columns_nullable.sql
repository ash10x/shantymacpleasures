-- Safe, additive payment schema repair for the existing production database.
-- This migration intentionally leaves all new payment columns nullable and
-- does not backfill existing orders, alter fulfillment status, or touch products.
-- Apply to a restored staging copy and verify a recoverable production backup
-- before applying to production. Do not run server/migrate.ts for this repair.

BEGIN;

ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method varchar(30);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS paypal_order_id varchar(100);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS paypal_request_key varchar(80);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS paypal_capture_id varchar(100);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS fygaro_request_key varchar(80);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS fygaro_reference varchar(40);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS fygaro_payment_reference varchar(100);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS fygaro_transaction_id varchar(100);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS fygaro_auth_code varchar(100);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status varchar(30);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_amount integer;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_currency varchar(3);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_date timestamp;

CREATE UNIQUE INDEX IF NOT EXISTS orders_paypal_request_key_unique ON orders (paypal_request_key);
CREATE UNIQUE INDEX IF NOT EXISTS orders_fygaro_request_key_unique ON orders (fygaro_request_key);
CREATE UNIQUE INDEX IF NOT EXISTS orders_fygaro_transaction_unique ON orders (fygaro_transaction_id);

COMMIT;
