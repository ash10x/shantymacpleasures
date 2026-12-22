import { Pool } from "@neondatabase/serverless";

const globalPool = globalThis as typeof globalThis & { shantyFygaroPool?: Pool };
const pool = globalPool.shantyFygaroPool ?? new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
if (process.env.NODE_ENV !== "production") globalPool.shantyFygaroPool = pool;

/** Locks the order group and deducts inventory once, after a verified Fygaro hook. */
export async function finalizeFygaroOrder(input: {
  reference: string; paymentReference: string; transactionId: string; authCode: string | null; amount: number; currency: string; paidAt: Date;
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const selected = await client.query<{
      id: number; product_id: number; quantity: number; total_price: number; discount_amount: number; shipping_cost: number;
      payment_status: string; fygaro_transaction_id: string | null;
    }>("SELECT id, product_id, quantity, total_price, discount_amount, shipping_cost, payment_status, fygaro_transaction_id FROM orders WHERE fygaro_reference = $1 ORDER BY id FOR UPDATE", [input.reference]);
    if (!selected.rowCount) throw new Error("Unknown Fygaro payment reference.");
    const rows = selected.rows;
    const expected = rows.reduce((sum, row) => sum + row.total_price, 0) - rows[0].discount_amount + rows[0].shipping_cost;
    if (input.currency !== "JMD" || input.amount !== expected) {
      const { releaseReservationsForOrder } = await import("./discounts");
      await releaseReservationsForOrder(rows.map((r) => r.id), "failed").catch(() => undefined);
      throw new Error("Fygaro payment amount or currency mismatch.");
    }
    if (rows.every((row) => row.payment_status === "paid")) {
      if (rows[0].fygaro_transaction_id === input.transactionId) {
        await client.query("COMMIT");
        const { completeReservationsForOrder } = await import("./discounts");
        await completeReservationsForOrder(rows.map((row) => row.id)).catch(() => undefined);
        return { alreadyPaid: true, orderIds: rows.map((row) => row.id) };
      }
      throw new Error("Order already paid by a different transaction.");
    }
    const quantities = new Map<number, number>();
    for (const row of rows) quantities.set(row.product_id, (quantities.get(row.product_id) ?? 0) + row.quantity);
    await client.query("SAVEPOINT inventory_adjustment");
    let inventoryIssue = false;
    for (const [productId, quantity] of quantities) {
      const stock = await client.query("UPDATE products SET quantity = quantity - $2 WHERE id = $1 AND quantity >= $2 RETURNING id", [productId, quantity]);
      if (!stock.rowCount) { inventoryIssue = true; break; }
    }
    if (inventoryIssue) await client.query("ROLLBACK TO SAVEPOINT inventory_adjustment");
    await client.query("RELEASE SAVEPOINT inventory_adjustment");
    await client.query(
      `UPDATE orders SET payment_status = 'paid', fygaro_transaction_id = CASE WHEN id = $7 THEN $2 ELSE NULL END,
       fygaro_auth_code = CASE WHEN id = $7 THEN $3 ELSE NULL END,
       fygaro_payment_reference = CASE WHEN id = $7 THEN $8 ELSE NULL END,
       payment_amount = $4, payment_currency = $5, payment_date = $6, status = $9
       WHERE fygaro_reference = $1`,
      [input.reference, input.transactionId, input.authCode, input.amount, input.currency, input.paidAt, rows[0].id, input.paymentReference, inventoryIssue ? "inventory_review" : "processing"],
    );
    await client.query("COMMIT");
    const { completeReservationsForOrder } = await import("./discounts");
    await completeReservationsForOrder(rows.map((row) => row.id)).catch(() => undefined);
    return { alreadyPaid: false, inventoryIssue, orderIds: rows.map((row) => row.id) };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
