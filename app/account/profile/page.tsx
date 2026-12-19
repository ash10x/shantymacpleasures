import { getCustomerProfile } from "@/server/actions/customerProfile";
import ProfileForm from "./ProfileForm";

export default async function ProfilePage() {
  const { customer, preferences } = await getCustomerProfile();
  return <ProfileForm customer={customer} preferences={preferences} />;
}
