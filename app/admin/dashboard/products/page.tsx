import { getProducts } from "@/server/actions/getProducts";
import { getProductCategories } from "@/server/actions/adminCategories";
import ProductsClient from "./ProductsClient";

export default async function ProductsPage() {
  const [products, categories] = await Promise.all([getProducts(), getProductCategories()]);
  return <ProductsClient products={products.map((product) => ({ ...product, imageAlt: product.imageAlt ?? "" }))} categories={categories.map((category) => category.name)} />;
}
