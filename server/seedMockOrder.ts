import "dotenv/config";
import db from "./index";
import { orders, shipments, shipmentEvents, products } from "./schema";

async function main() {
  // pick an existing product
  const [product] = await db.select().from(products).limit(1);
  if (!product) throw new Error("No products found");

  const [order] = await db.insert(orders).values({
    orderNumber: `ORD-${Math.random().toString(36).slice(2, 12).toUpperCase()}`,
    productId: product.id,
    quantity: 2,
    totalPrice: product.price * 2,
    productColor: "",
    customerName: "Test Customer",
    customerEmail: "test@example.com",
    customerPhone: "+1 876 555 0123",
    customerAddress: "123 Test Street",
    customerCity: "Kingston",
    couponCode: null,
    discountAmount: 0,
    shippingOptionId: null,
    shippingOptionName: "Standard Shipping",
    shippingCost: 500,
    status: "shipped",
    paymentMethod: "manual",
    paymentStatus: "paid",
    paymentAmount: product.price * 2 + 500,
    paymentCurrency: "JMD",
  }).returning();

  const [shipment] = await db.insert(shipments).values({
    orderId: order.id,
    carrierName: "FastShip Courier",
    trackingNumber: "FS123456789",
    trackingUrl: "https://example.com/track/FS123456789",
    shipmentStatus: "in_transit",
    shippedAt: new Date(),
    estimatedDeliveryAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
  }).returning();

  await db.insert(shipmentEvents).values([
    { shipmentId: shipment.id, status: "placed", description: "Order received", location: "Warehouse", visibleToCustomer: true, eventTimestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
    { shipmentId: shipment.id, status: "shipped", description: "Handed to carrier", location: "Distribution center", visibleToCustomer: true, eventTimestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) },
    { shipmentId: shipment.id, status: "in_transit", description: "In transit to destination", location: "On the way", visibleToCustomer: true, eventTimestamp: new Date() },
  ]);

  console.log("Mock order created. Order ID:", order.id);
  console.log("Email:", order.customerEmail);
  console.log("Tracking number:", shipment.trackingNumber);
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });