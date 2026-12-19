import db from "./server/index";
import { products } from "./server/schema";
async function main() {
  const rows = await db.select({ id: products.id, name: products.name, image: products.image, images: products.images }).from(products).limit(10);
  console.log(JSON.stringify(rows, null, 2));
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
