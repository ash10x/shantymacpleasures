import { getFaqs } from "@/server/actions/adminFaqs";
import FaqsClient from "./FaqsClient";

export default async function FaqsPage() {
  const items = await getFaqs();
  return <FaqsClient items={items} />;
}
