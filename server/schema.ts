import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
  jsonb,
} from "drizzle-orm/pg-core";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const messages = pgTable("messages", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 255 }),  // no unique — customers can message more than once
  message: text("message"),
  read: boolean().notNull().default(false),
  replied: boolean().notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  email: varchar({ length: 255 }).notNull().unique(),
  consentedAt: timestamp("consented_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  active: boolean().notNull().default(true),
});

export const galleryMedia = pgTable("gallery_media", {
  id: varchar({ length: 80 }).primaryKey(),
  mediaType: varchar("media_type", { length: 10 }).notNull().default("image"),
  mediaUrl: text("media_url").notNull(),
  thumbnailUrl: text("thumbnail_url"),
  category: varchar({ length: 80 }).notNull(),
  title: varchar({ length: 160 }).notNull(),
  description: varchar({ length: 500 }).notNull().default(""),
  alt: varchar({ length: 255 }).notNull().default(""),
  featured: boolean().notNull().default(false),
  displayOrder: integer("display_order").notNull().default(0),
  shape: varchar({ length: 12 }).notNull().default("portrait"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const productCategories = pgTable("product_categories", {
  name: varchar({ length: 255 }).primaryKey(),
  description: varchar({ length: 1000 }).notNull().default(""),
  image: text().notNull().default(""),
  bannerTitle: varchar("banner_title", { length: 160 }).notNull().default(""),
  displayOrder: integer("display_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const products = pgTable("products", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: varchar({ length: 255 }).notNull(),
  price: integer().notNull(),
  quantity: integer().notNull(),
  description: varchar({ length: 255 }).notNull(),
  image: text().notNull(),
  imageAlt: varchar("image_alt", { length: 255 }),
  images: text().array().notNull().default(sql`'{}'::text[]`),
  category: varchar({ length: 255 }).notNull().references(() => productCategories.name, { onUpdate: "cascade", onDelete: "restrict" }),
  colors: text().array().notNull().default(sql`'{}'::text[]`),
  featured: boolean().notNull().default(false),
  bestseller: boolean().notNull().default(false),
});

export const orders = pgTable("orders", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  productId: integer("product_id").notNull(),
  quantity: integer().notNull(),
  totalPrice: integer("total_price").notNull(),
  productColor: varchar("product_color", { length: 255 }).notNull().default(""),
  customerName: varchar("customer_name", { length: 255 }).notNull(),
  customerEmail: varchar("customer_email", { length: 255 }).notNull(),
  customerPhone: varchar("customer_phone", { length: 30 }),
  customerAddress: varchar("customer_address", { length: 500 }),
  customerCity: varchar("customer_city", { length: 255 }),
  couponCode: varchar("coupon_code", { length: 100 }),
  discountAmount: integer("discount_amount").notNull().default(0),
  shippingOptionId: integer("shipping_option_id"),
  shippingOptionName: varchar("shipping_option_name", { length: 255 }),
  shippingCost: integer("shipping_cost").notNull().default(0),
  status: varchar("status", { length: 50 }).notNull().default("pending"),
  // Nullable to support legacy orders without inventing historical payment data.
  paymentMethod: varchar("payment_method", { length: 30 }),
  paypalOrderId: varchar("paypal_order_id", { length: 100 }),
  paypalRequestKey: varchar("paypal_request_key", { length: 80 }),
  paypalCaptureId: varchar("paypal_capture_id", { length: 100 }),
  fygaroRequestKey: varchar("fygaro_request_key", { length: 80 }),
  fygaroReference: varchar("fygaro_reference", { length: 40 }),
  fygaroPaymentReference: varchar("fygaro_payment_reference", { length: 100 }),
  fygaroTransactionId: varchar("fygaro_transaction_id", { length: 100 }),
  fygaroAuthCode: varchar("fygaro_auth_code", { length: 100 }),
  paymentStatus: varchar("payment_status", { length: 30 }),
  paymentAmount: integer("payment_amount"),
  paymentCurrency: varchar("payment_currency", { length: 3 }),
  paymentDate: timestamp("payment_date"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  uniqueIndex("orders_paypal_request_key_unique").on(table.paypalRequestKey),
  uniqueIndex("orders_fygaro_request_key_unique").on(table.fygaroRequestKey),
  uniqueIndex("orders_fygaro_transaction_unique").on(table.fygaroTransactionId),
]);

export const coupons = pgTable("coupons", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  code: varchar({ length: 50 }).notNull().unique(),
  type: varchar({ length: 20 }).notNull().default("percent"), // "percent" | "flat"
  amount: integer().notNull(), // percent 1-100 or JMD cents for flat coupons
  minOrder: integer("min_order").notNull().default(0), // JMD cents
  maxUses: integer("max_uses"),
  uses: integer().notNull().default(0),
  active: boolean().notNull().default(true),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const shippingOptions = pgTable("shipping_options", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  parentId: integer("parent_id").references((): AnyPgColumn => shippingOptions.id, { onDelete: "cascade" }),
  name: varchar({ length: 120 }).notNull(),
  description: varchar({ length: 500 }).notNull().default(""),
  price: integer().notNull().default(0), // whole JMD
  active: boolean().notNull().default(true),
  displayOrder: integer("display_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const faqs = pgTable("faqs", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  question: varchar({ length: 255 }).notNull(),
  answer: text().notNull(),
  displayOrder: integer("display_order").notNull().default(0),
  active: boolean().notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const cookieBanner = pgTable("cookie_banner", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  enabled: boolean().notNull().default(true),
  message: text().notNull().default("We use cookies to keep your cart and improve your experience. You can accept or decline non-essential cookies."),
  acceptLabel: varchar("accept_label", { length: 40 }).notNull().default("Accept"),
  declineLabel: varchar("decline_label", { length: 40 }).notNull().default("Decline"),
  privacyLabel: varchar("privacy_label", { length: 80 }).notNull().default("Privacy Policy"),
  privacyUrl: varchar("privacy_url", { length: 255 }).notNull().default("/privacy"),
  position: varchar({ length: 10 }).notNull().default("bottom"), // "top" | "bottom"
  showDecline: boolean("show_decline").notNull().default(true),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const whatsappContact = pgTable("whatsapp_contact", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  enabled: boolean().notNull().default(true),
  phoneNumber: varchar("phone_number", { length: 40 }).notNull().default(""),
  message: text().notNull().default("Hi, I would like to know more about your products."),
  label: varchar({ length: 80 }).notNull().default("Chat with us on WhatsApp"),
  position: varchar({ length: 20 }).notNull().default("bottom-right"), // "bottom-right" | "bottom-left"
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const users = pgTable("users", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  username: varchar({ length: 100 }).notNull().unique(),
  email: varchar({ length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: varchar({ length: 20 }).notNull().default("admin"), // "super_admin" | "admin"
  createdAt: timestamp("created_at").defaultNow(),
});

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  userId: integer("user_id").notNull(),
  tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const logs = pgTable("logs", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  action: varchar({ length: 255 }).notNull(),
  entity: varchar({ length: 100 }),
  entityId: integer("entity_id"),
  details: text("details"),
  performedBy: integer("performed_by"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const seasonalCampaigns = pgTable("seasonal_campaigns", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: varchar({ length: 180 }).notNull(),
  slug: varchar({ length: 200 }).notNull().unique(),
  description: text().notNull().default(""),
  type: varchar({ length: 40 }).notNull().default("custom"),
  notes: text().notNull().default(""),
  status: varchar({ length: 20 }).notNull().default("draft"),
  timezone: varchar({ length: 80 }).notNull().default("America/Jamaica"),
  startsAt: timestamp("starts_at"),
  endsAt: timestamp("ends_at"),
  config: jsonb().notNull().default(sql`'{}'::jsonb`),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

