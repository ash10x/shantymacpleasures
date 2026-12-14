import { getProducts } from "./server/actions/getProducts";

getProducts()
  .then((rows) => {
    const output = rows.map(({ id, name, image, imageAlt, quantity, featured, bestseller }) => ({
      id,
      name,
      image,
      imageAlt,
      quantity,
      featured,
      bestseller,
    }));
    process.stdout.write(JSON.stringify(output, null, 2));
  })
  .catch((error: unknown) => {
    process.stderr.write(error instanceof Error ? `${error.name}: ${error.message}` : "catalog query failed");
    process.exitCode = 1;
  });
