import { test } from "node:test";
import assert from "node:assert/strict";
import "dotenv/config";
import { isDiscountActiveNow, computeLineDiscountAmount } from "../server/lib/discounts";

const base = {
  name: "t",
  title: "",
  description: "",
  badge: "",
  type: "percent",
  value: 10,
  code: null,
  autoApply: true,
  appliesTo: "all",
  minOrder: 0,
  minQuantity: 0,
  maxDiscount: null,
  maxUses: null,
  uses: 0,
  perCustomerLimit: null,
  stackable: false,
  priority: 0,
  timezone: "America/Jamaica",
  createdBy: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

test("isDiscountActiveNow returns false for inactive discounts", () => {
  const discount = { ...base, id: 1, active: false, status: "active", startsAt: null, endsAt: null };
  assert.equal(isDiscountActiveNow(discount), false);
});

test("isDiscountActiveNow returns true for active in-window discounts", () => {
  const now = new Date("2026-06-01T00:00:00Z");
  const discount = {
    ...base,
    id: 2,
    active: true,
    status: "active",
    startsAt: new Date("2026-01-01T00:00:00Z"),
    endsAt: new Date("2026-12-31T23:59:59Z"),
  };
  assert.equal(isDiscountActiveNow(discount, now), true);
});

test("isDiscountActiveNow returns false after end date", () => {
  const now = new Date("2027-01-01T00:00:00Z");
  const discount = { ...base, id: 3, active: true, status: "active", startsAt: null, endsAt: new Date("2026-12-31T23:59:59Z") };
  assert.equal(isDiscountActiveNow(discount, now), false);
});

test("computeLineDiscountAmount percent", () => {
  const d = { type: "percent", value: 10 } as unknown;
  const p = { price: 1000 } as unknown;
  assert.equal(computeLineDiscountAmount(d as never, p as never, 2), 200);
});

test("computeLineDiscountAmount fixed (cents)", () => {
  const d = { type: "fixed", value: 50000 } as unknown; // 500 JMD in cents
  const p = { price: 1000 } as unknown;
  assert.equal(computeLineDiscountAmount(d as never, p as never, 1), 500);
});

test("computeLineDiscountAmount sale_price", () => {
  const d = { type: "sale_price", value: 70000 } as unknown; // sale price 700 JMD
  const p = { price: 1000 } as unknown;
  assert.equal(computeLineDiscountAmount(d as never, p as never, 2), 600);
});

test("computeLineDiscountAmount sale_price no discount if sale >= price", () => {
  const d = { type: "sale_price", value: 120000 } as unknown;
  const p = { price: 1000 } as unknown;
  assert.equal(computeLineDiscountAmount(d as never, p as never, 1), 0);
});

test("computeLineDiscountAmount fixed capped by line total", () => {
  const d = { type: "fixed", value: 1000000 } as unknown;
  const p = { price: 100 } as unknown;
  assert.equal(computeLineDiscountAmount(d as never, p as never, 1), 100);
});

test("isDiscountActiveNow returns false before start date", () => {
  const now = new Date("2025-01-01T00:00:00Z");
  const discount = { ...base, id: 4, active: true, status: "scheduled", startsAt: new Date("2026-01-01T00:00:00Z"), endsAt: null };
  assert.equal(isDiscountActiveNow(discount, now), false);
});

test("computeLineDiscountAmount percent", () => {
  const d = { type: "percent", value: 10 } as unknown;
  const p = { price: 1000 } as unknown;
  assert.equal(computeLineDiscountAmount(d as never, p as never, 2), 200);
});

test("computeLineDiscountAmount fixed (cents)", () => {
  const d = { type: "fixed", value: 50000 } as unknown; // 500 JMD in cents
  const p = { price: 1000 } as unknown;
  assert.equal(computeLineDiscountAmount(d as never, p as never, 1), 500);
});

test("computeLineDiscountAmount sale_price", () => {
  const d = { type: "sale_price", value: 70000 } as unknown; // sale price 700 JMD
  const p = { price: 1000 } as unknown;
  assert.equal(computeLineDiscountAmount(d as never, p as never, 2), 600);
});

test("computeLineDiscountAmount sale_price no discount if sale >= price", () => {
  const d = { type: "sale_price", value: 120000 } as unknown;
  const p = { price: 1000 } as unknown;
  assert.equal(computeLineDiscountAmount(d as never, p as never, 1), 0);
});

test("computeLineDiscountAmount fixed capped by line total", () => {
  const d = { type: "fixed", value: 1000000 } as unknown;
  const p = { price: 100 } as unknown;
  assert.equal(computeLineDiscountAmount(d as never, p as never, 1), 100);
});
