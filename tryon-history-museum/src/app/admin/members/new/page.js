import AdminNewMemberSection from "@/components/AdminNewMemberSection";

export const metadata = {
  title: "Add Member | Admin | Tryon History Museum",
};

import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {redirect} from "next/navigation";
export default async function AdminNewMemberPage() {
  if (!(await verifyAdmin()).isAdmin) redirect("/admin/members");
  return <AdminNewMemberSection live={process.env.VERCEL_ENV==="production"} />;
}

