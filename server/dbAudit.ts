import { config } from "dotenv";
config({ path: [".env.local", ".env"] });

import { neon } from "@neondatabase/serverless";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not configured.");

  const sql = neon(connectionString);
  const [tables, columns, constraints, indexes, tableStats, orderStatuses, productStats] = await Promise.all([
    sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`,
    sql`SELECT table_name, column_name, data_type, udt_name, is_nullable, column_default, character_maximum_length
        FROM information_schema.columns WHERE table_schema = 'public' ORDER BY table_name, ordinal_position`,
    sql`SELECT table_name, constraint_name, constraint_type
        FROM information_schema.table_constraints WHERE table_schema = 'public' ORDER BY table_name, constraint_type, constraint_name`,
    sql`SELECT tablename AS table_name, indexname AS index_name, indexdef AS definition
        FROM pg_indexes WHERE schemaname = 'public' ORDER BY tablename, indexname`,
    sql`SELECT relname AS table_name, n_live_tup AS estimated_rows
        FROM pg_stat_user_tables WHERE schemaname = 'public' ORDER BY relname`,
    sql`SELECT status, count(*)::int AS count FROM orders GROUP BY status ORDER BY status`,
    sql`SELECT count(*)::int AS total, count(*) FILTER (WHERE quantity > 0)::int AS in_stock,
        count(*) FILTER (WHERE featured)::int AS featured, count(*) FILTER (WHERE bestseller)::int AS bestseller
        FROM products`,
  ]);

  process.stdout.write(`${JSON.stringify({
    note: "Read-only metadata and aggregate audit. No customer or order detail rows were selected.",
    tables,
    columns,
    constraints,
    indexes,
    estimatedTableRows: tableStats,
    orderCountsByFulfillmentStatus: orderStatuses,
    productCounts: productStats,
  }, null, 2)}\n`);
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : "Database audit failed"}\n`);
  process.exitCode = 1;
});
