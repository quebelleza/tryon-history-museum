import { redirect } from "next/navigation";
import { Suspense } from "react";
import AdminFinancesSection from "@/components/AdminFinancesSection";
import { verifyAdmin } from "@/lib/supabase/adminAuth";

export const metadata = {
  title: "Finances | Admin | Tryon History Museum",
};

export default async function AdminFinancesPage() {
  const { canFinance } = await verifyAdmin();
  if (!canFinance) redirect("/admin/dashboard");
  return (
    <Suspense>
      <AdminFinancesSection />
    </Suspense>
  );
}

