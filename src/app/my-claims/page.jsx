import { redirect } from "next/navigation";

export default function MyClaimsPage() {
  redirect("/profile?tab=claims");
}
