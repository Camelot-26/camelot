import { redirect } from "next/navigation";

/** Contact and General Enquiry are one form now, on the Contact page. */
export default function GeneralEnquiryPage() {
  redirect("/contact");
}
