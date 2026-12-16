import { getProducts } from "@/server/actions/getProducts";
import { getProductCategoryOptions } from "@/server/actions/adminCategories";
import ProductsClient from "./ProductsClient";

export default async function ProductsPage() {
  const [products, categoryData] = await Promise.all([getProducts(), getProductCategoryOptions()]);
  return <ProductsClient products={products.map((product) => ({ ...product, imageAlt: product.imageAlt ?? "" }))} categories={categoryData.categories.map((category) => category.name)} categoryManagementConfigured={categoryData.configured} />;
}
