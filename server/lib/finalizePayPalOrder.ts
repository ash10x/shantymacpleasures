import { Pool } from "@neondatabase/serverless";

const globalPool = globalThis as typeof globalThis & { shantyPayPalPool?: Pool };
const pool = globalPool.shantyPayPalPool ?? new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
if (process.env.NODE_ENV !== "production") globalPool.shantyPayPalPool = pool;

/** Atomically marks an order group paid and decrements each product's stock once. */
export async function finalizePayPalOrder(paypalOrderId: string, captureId: string) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const selected = await client.query<{
      id: number; product_id: number; quantity: number; total_price: number; discount_amount: number; shipping_cost: number; payment_status: string;
    }>(
      `SELECT id, product_id, quantity, total_price, discount_amount, shipping_cost, payment_status
       FROM orders WHERE paypal_order_id = $1 ORDER BY id FOR UPDATE`,
      [paypalOrderId],
    );
    if (!selected.rowCount) throw new Error("PayPal order is not associated with a local order.");
    if (selected.rows.every((row) => row.payment_status === "paid")) {
      await client.query("COMMIT");
      const { completeReservationsForOrder } = await import("./discounts");
      await completeReservationsForOrder(selected.rows.map((row) => row.id)).catch(() => undefined);
      return { alreadyPaid: true, orderIds: selected.rows.map((row) => row.id) };
    }

    const quantities = new Map<number, number>();
    for (const row of selected.rows) quantities.set(row.product_id, (quantities.get(row.product_id) ?? 0) + row.quantity);
    await client.query("SAVEPOINT inventory_adjustment");
    let inventoryIssue = false;
    for (const [productId, quantity] of quantities) {
      const stock = await client.query(
        "UPDATE products SET quantity = quantity - $2 WHERE id = $1 AND quantity >= $2 RETURNING id",
        [productId, quantity],
      );
      if (!stock.rowCount) { inventoryIssue = true; break; }
    }
    if (inventoryIssue) await client.query("ROLLBACK TO SAVEPOINT inventory_adjustment");
    await client.query("RELEASE SAVEPOINT inventory_adjustment");
    const totalAmount = selected.rows.reduce((sum, row) => sum + row.total_price, 0) - selected.rows[0].discount_amount + selected.rows[0].shipping_cost;
    await client.query(
      `UPDATE orders SET payment_status = 'paid', paypal_capture_id = $2, payment_amount = $3,
       payment_currency = 'JMD', payment_date = now(), status = $4 WHERE paypal_order_id = $1`,
      [paypalOrderId, captureId, totalAmount, inventoryIssue ? "inventory_review" : "processing"],
    );
    await client.query("COMMIT");
    const { completeReservationsForOrder } = await import("./discounts");
    await completeReservationsForOrder(selected.rows.map((row) => row.id)).catch(() => undefined);
    return { alreadyPaid: false, inventoryIssue, orderIds: selected.rows.map((row) => row.id) };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
