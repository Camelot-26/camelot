import { redirect } from "next/navigation";

/** Website contact messages now live in the one Enquiries inbox. */
export default function AdminContactUsPage() {
  redirect("/admin/enquiries?type=CONTACT");
}
