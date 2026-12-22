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
  videos: text().array().notNull().default(sql`'{}'::text[]`),
  category: varchar({ length: 255 }).notNull().references(() => productCategories.name, { onUpdate: "cascade", onDelete: "restrict" }),
  colors: text().array().notNull().default(sql`'{}'::text[]`),
  colorImages: jsonb("color_images").notNull().default(sql`'{}'::jsonb`),
  featured: boolean().notNull().default(false),
  bestseller: boolean().notNull().default(false),
});

export const orders = pgTable("orders", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  orderNumber: varchar("order_number", { length: 40 }).notNull().unique(),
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
  couponReservationReleased: boolean("coupon_reservation_released").notNull().default(false),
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
  customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),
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

export const customers = pgTable("customers", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  firstName: varchar("first_name", { length: 120 }).notNull().default(""),
  lastName: varchar("last_name", { length: 120 }).notNull().default(""),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  phoneNumber: varchar("phone_number", { length: 40 }),
  profileImage: text("profile_image"),
  emailVerifiedAt: timestamp("email_verified_at"),
  accountStatus: varchar("account_status", { length: 20 }).notNull().default("active"),
  marketingConsent: boolean("marketing_consent").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const customerAddresses = pgTable("customer_addresses", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  label: varchar({ length: 80 }).notNull().default("Home"),
  recipientFirstName: varchar("recipient_first_name", { length: 120 }).notNull().default(""),
  recipientLastName: varchar("recipient_last_name", { length: 120 }).notNull().default(""),
  phoneNumber: varchar("phone_number", { length: 40 }),
  addressLine1: varchar("address_line_1", { length: 255 }).notNull().default(""),
  addressLine2: varchar("address_line_2", { length: 255 }),
  city: varchar({ length: 120 }).notNull().default(""),
  stateOrProvince: varchar("state_or_province", { length: 120 }),
  postalCode: varchar("postal_code", { length: 40 }),
  country: varchar({ length: 120 }).notNull().default("Jamaica"),
  isDefaultShipping: boolean("is_default_shipping").notNull().default(false),
  isDefaultBilling: boolean("is_default_billing").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const wishlists = pgTable("wishlists", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }).unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const wishlistItems = pgTable("wishlist_items", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  wishlistId: integer("wishlist_id").notNull().references(() => wishlists.id, { onDelete: "cascade" }),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("wishlist_items_unique").on(table.wishlistId, table.productId)]);

export const customerPreferences = pgTable("customer_preferences", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }).unique(),
  marketingEmailConsent: boolean("marketing_email_consent").notNull().default(false),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const customerVerificationTokens = pgTable("customer_verification_tokens", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const customerPasswordResetTokens = pgTable("customer_password_reset_tokens", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const customerSessions = pgTable("customer_sessions", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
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

export const shipments = pgTable("shipments", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  carrierName: varchar("carrier_name", { length: 120 }).notNull().default(""),
  trackingNumber: varchar("tracking_number", { length: 255 }).notNull().default(""),
  trackingUrl: text("tracking_url").notNull().default(""),
  shipmentStatus: varchar("shipment_status", { length: 40 }).notNull().default("pending"),
  shippedAt: timestamp("shipped_at"),
  estimatedDeliveryAt: timestamp("estimated_delivery_at"),
  deliveredAt: timestamp("delivered_at"),
  internalNotes: text("internal_notes").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const shipmentEvents = pgTable("shipment_events", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  shipmentId: integer("shipment_id").notNull().references(() => shipments.id, { onDelete: "cascade" }),
  status: varchar({ length: 40 }).notNull(),
  description: text().notNull().default(""),
  location: varchar({ length: 255 }),
  eventSource: varchar("event_source", { length: 40 }).notNull().default("manual"),
  visibleToCustomer: boolean("visible_to_customer").notNull().default(true),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  eventTimestamp: timestamp("event_timestamp").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const notificationRecords = pgTable("notification_records", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  shipmentId: integer("shipment_id").references(() => shipments.id, { onDelete: "cascade" }),
  notificationType: varchar("notification_type", { length: 60 }).notNull(),
  recipientEmail: varchar("recipient_email", { length: 255 }).notNull(),
  deliveryStatus: varchar("delivery_status", { length: 30 }).notNull().default("pending"),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("notification_records_unique").on(table.orderId, table.notificationType, table.shipmentId),
]);

export const rateLimits = pgTable("rate_limits", {
  key: varchar("key", { length: 255 }).primaryKey(),
  windowStart: timestamp("window_start").notNull().defaultNow(),
  count: integer().notNull().default(0),
});

export const discounts = pgTable("discounts", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: varchar("name", { length: 180 }).notNull(),
  title: varchar("title", { length: 180 }).notNull().default(""),
  description: text().notNull().default(""),
  badge: varchar({ length: 80 }).notNull().default(""),
  type: varchar({ length: 30 }).notNull().default("percent"), // percent | fixed | sale_price | buy_x_get_y
  value: integer().notNull().default(0), // percent 1-100, cents for fixed, cents for sale price
  code: varchar({ length: 50 }),
  autoApply: boolean("auto_apply").notNull().default(true),
  appliesTo: varchar("applies_to", { length: 20 }).notNull().default("all"), // all | products | categories
  minOrder: integer("min_order").notNull().default(0), // cents
  minQuantity: integer("min_quantity").notNull().default(0),
  maxDiscount: integer("max_discount"), // cents cap
  maxUses: integer("max_uses"),
  uses: integer().notNull().default(0),
  perCustomerLimit: integer("per_customer_limit"),
  stackable: boolean().notNull().default(false),
  priority: integer().notNull().default(0),
  active: boolean().notNull().default(true),
  status: varchar({ length: 20 }).notNull().default("draft"), // draft | scheduled | active | expired | inactive
  timezone: varchar({ length: 80 }).notNull().default("America/Jamaica"),
  startsAt: timestamp("starts_at"),
  endsAt: timestamp("ends_at"),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("discounts_code_unique").on(table.code),
]);

export const discountProducts = pgTable("discount_products", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  discountId: integer("discount_id").notNull().references(() => discounts.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => products.id, { onDelete: "cascade" }),
  category: varchar({ length: 255 }),
}, (table) => [
  uniqueIndex("discount_products_unique").on(table.discountId, table.productId, table.category),
]);

export const discountRedemptions = pgTable("discount_redemptions", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  discountId: integer("discount_id").notNull().references(() => discounts.id, { onDelete: "cascade" }),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),
  customerEmail: varchar("customer_email", { length: 255 }),
  amount: integer().notNull().default(0),
  code: varchar({ length: 50 }),
  status: varchar({ length: 20 }).notNull().default("pending"), // pending | completed | released | expired | failed
  expiresAt: timestamp("expires_at"),
  releasedAt: timestamp("released_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const orderDiscounts = pgTable("order_discounts", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  discountId: integer("discount_id"),
  discountName: varchar("discount_name", { length: 180 }).notNull().default(""),
  discountCode: varchar("discount_code", { length: 50 }),
  originalPrice: integer("original_price").notNull().default(0),
  discountAmount: integer("discount_amount").notNull().default(0),
  finalPrice: integer("final_price").notNull().default(0),
  quantity: integer().notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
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

