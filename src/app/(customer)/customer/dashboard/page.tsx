import { redirect } from "next/navigation";

/** My Rewards is the guest's home page now. */
export default function CustomerDashboardPage() {
  redirect("/customer/rewards");
}
