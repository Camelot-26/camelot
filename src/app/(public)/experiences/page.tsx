import { redirect } from "next/navigation";

/** An unlinked page left from an earlier template (it described rooms and a lodge). The home page covers Camelot. */
export default function Page() {
  redirect("/");
}
