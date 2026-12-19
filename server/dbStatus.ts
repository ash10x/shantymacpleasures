import { config } from "dotenv";
config({ path: [".env.local", ".env"] });

import { neon } from "@neondatabase/serverless";

const requiredColumns: Record<string, string[]> = {
  products: ["id", "name", "price", "quantity", "description", "image", "image_alt", "images", "videos", "color_images", "category", "colors", "featured", "bestseller"],
  messages: ["id", "name", "email", "message", "read", "replied", "created_at"],
  newsletter_subscribers: ["id", "email", "consented_at", "created_at", "active"],
  gallery_media: ["id", "media_type", "media_url", "thumbnail_url", "category", "title", "description", "alt", "featured", "display_order", "shape", "created_at", "updated_at"],
  product_categories: ["name", "description", "image", "banner_title", "display_order", "created_at", "updated_at"],
  orders: [
    "id", "product_id", "quantity", "total_price", "product_color", "customer_name", "customer_email",
    "customer_phone", "customer_address", "customer_city", "coupon_code", "discount_amount", "status", "payment_method",
    "paypal_order_id", "paypal_request_key", "paypal_capture_id", "fygaro_request_key", "fygaro_reference",
    "fygaro_payment_reference", "fygaro_transaction_id", "fygaro_auth_code", "payment_status",
    "payment_amount", "payment_currency", "payment_date", "created_at",
  ],
  coupons: ["id", "code", "type", "amount", "min_order", "max_uses", "uses", "active", "expires_at", "created_at"],
  users: ["id", "username", "email", "password_hash", "role", "created_at"],
  password_reset_tokens: ["id", "user_id", "token_hash", "expires_at", "used_at", "created_at"],
  logs: ["id", "action", "entity", "entity_id", "details", "performed_by", "created_at"],
  cookie_banner: ["id", "enabled", "message", "accept_label", "decline_label", "privacy_label", "privacy_url", "position", "show_decline", "updated_at"],
  faqs: ["id", "question", "answer", "display_order", "active", "created_at", "updated_at"],
  whatsapp_contact: ["id", "enabled", "phone_number", "message", "label", "position", "updated_at"],
};

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not configured.");

  const sql = neon(connectionString);
  const rows = await sql`
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('products', 'orders', 'messages', 'newsletter_subscribers', 'gallery_media', 'product_categories', 'coupons', 'users', 'password_reset_tokens', 'logs', 'cookie_banner', 'faqs', 'whatsapp_contact')
  ` as Array<{ table_name: string; column_name: string }>;
  const actual = new Map<string, Set<string>>();
  for (const row of rows) {
    const columns = actual.get(row.table_name) ?? new Set<string>();
    columns.add(row.column_name);
    actual.set(row.table_name, columns);
  }

  const missing = Object.entries(requiredColumns).flatMap(([table, columns]) =>
    columns.filter((column) => !actual.get(table)?.has(column)).map((column) => `${table}.${column}`),
  );
  if (missing.length) {
    throw new Error(`Database schema is missing columns: ${missing.join(", ")}.`);
  }
  process.stdout.write("Database schema check passed for all application tables. No records were read or changed.\n");
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : "Database schema check failed"}\n`);
  process.exitCode = 1;
});
