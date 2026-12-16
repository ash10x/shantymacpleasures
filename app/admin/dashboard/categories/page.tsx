import { getCategoryAdminData } from "@/server/actions/adminCategories";
import CategoriesClient from "./CategoriesClient";

export default async function CategoriesPage() {
  const { categories, configured } = await getCategoryAdminData();
  return <CategoriesClient categories={categories} configured={configured} />;
}
