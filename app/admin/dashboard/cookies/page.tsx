import { getCookieBanner } from "@/server/actions/adminCookieBanner";
import CookiesClient from "./CookiesClient";

export default async function CookiesPage() {
  const settings = await getCookieBanner();
  return <CookiesClient settings={settings} />;
}
