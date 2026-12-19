import db from "./server/index";
import { products } from "./server/schema";
import { sql } from "drizzle-orm";
async function main() {
  const rows = await db.select({ id: products.id, name: products.name, images: products.images }).from(products);
  const nonempty = rows.filter(r => Array.isArray(r.images) && r.images.length > 0);
  console.log("total", rows.length, "nonempty", nonempty.length);
  console.log(JSON.stringify(nonempty.slice(0,3), null, 2));
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
