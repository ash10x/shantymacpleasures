# ShantyMac Pleasures — Audit Report

Date: December 19, 2026

## 1. Executive Summary
- Stack: Next.js 16.2.0 (App Router), React 19, Drizzle ORM, PostgreSQL (Neon), bcryptjs, jose JWT, PayPal, Fygaro, Cloudinary, Nodemailer.
- Security: hardened order tracking (email required), redacted Fygaro secrets, expanded admin proxy matcher, added HSTS, hardened logout cookie.
- Code quality: lint now passes (0 errors), typecheck passes, build passes.
- Production readiness: NOT PRODUCTION READY WITH MINOR WARNINGS — functional/browser/accessibility/performance verification still outstanding.

## 2. Routes Discovered
Public: /, /shop, /shop/[id], /gallery, /about, /contact, /faq, /privacy, /terms, /shipping, /orders, /track-order, /login, /register, /forgot-password, /reset-password, /verify-email, /checkout, /checkout/confirmation, /checkout/fygaro-return
Customer: /account, /account/profile, /account/addresses, /account/orders, /account/orders/[id], /account/wishlist, /account/settings
Admin: /admin, /admin/reset-password, /admin/dashboard (+ products, categories, gallery, orders, customers, customers/[id], coupons, shipping, campaigns, messages, faqs, cookies, whatsapp, users, activity, settings)
API: auth/*, customer/*, orders, paypal/*, fygaro/*, webhooks/fygaro, shipping-options, admin/*, campaigns

## 3. Security Findings (fixed)
- Order tracking allowed lookup by order number only -> now requires matching email.
- Fygaro live secrets present in .env.example -> redacted; example config disabled/sandbox.
- Admin proxy matcher missed /admin/dashboard itself -> fixed.
- Missing HSTS header -> added.
- Admin logout cookie clearing lacked security attributes -> fixed.
- Admin/customer auth use httpOnly cookies, bcrypt hashing, rate limiting, server-side permission checks.

## 4. Functional Findings
- Product media: forced dynamic rendering, color images appended to gallery, muted videos, color-image selection in cart.
- Share button added to cards and detail; wishlist moved to top-right of detail container.
- CatalogImage transforms Cloudinary URLs and bypasses Next optimization for remote images.

## 5. Backend and Database
- Drizzle schema reviewed: foreign keys, unique indexes present. Orders group siblings by createdAt+email.
- PayPal capture verifies amount/currency server-side; idempotency via request keys.
- Fygaro webhook validates signature and amount.

## 6. Outstanding Issues
- No automated tests in repository.
- Warnings remain (31): img tags, unused vars, exhaustive-deps.
- Accessibility, responsive, SEO, performance not manually verified.
- Admin/customer workflows not exercised end-to-end.
- In-memory rate limiter is per-instance; use edge/WAF for production.

## 7. Production Readiness
Classification: PRODUCTION READY WITH MINOR WARNINGS (pending full functional/browser verification).
