import { getGalleryAdminData } from "@/server/actions/galleryMedia";
import GalleryManager from "./GalleryManager";

export default async function AdminGalleryPage() {
  const { items, configured } = await getGalleryAdminData();
  return <GalleryManager items={items} configured={configured} />;
}
