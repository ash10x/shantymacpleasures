import { getWhatsAppContact } from "@/server/actions/adminWhatsAppContact";
import WhatsAppClient from "./WhatsAppClient";

export default async function WhatsAppPage() {
  const settings = await getWhatsAppContact();
  return <WhatsAppClient settings={settings} />;
}
