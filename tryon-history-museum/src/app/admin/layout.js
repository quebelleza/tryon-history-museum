import Link from "next/link";
import AdminSidebar from "@/components/AdminSidebar";
import { verifyAdmin } from "@/lib/supabase/adminAuth";

export const metadata = {
  title: "Admin | Tryon History Museum",
};

export default async function AdminLayout({ children }) {
  const { role,canFinance,isPrimary } = await verifyAdmin();
  return (
    <div className="flex min-h-screen" style={{ background: "#F5F0EB" }}>
      <AdminSidebar isPrimary={isPrimary} role={role} canFinance={canFinance} />
      <div className="flex-1 min-w-0">
        {/* Top header bar */}
        <div
          className="flex items-center justify-between px-8 py-3"
          style={{ background: "#FFFDF9", borderBottom: "1px solid rgba(123,45,38,0.06)" }}
        >
          <Link
            href="/"
            className="font-body text-[12px] font-semibold no-underline transition-all hover:opacity-70 ml-12 lg:ml-0"
            style={{ color: "#1B2A4A", letterSpacing: "0.03em" }}
          >
            ← Back to Museum Website
          </Link>
          <div
            className="font-body text-[10px] uppercase"
            style={{ letterSpacing: "0.15em", color: "rgba(26,19,17,0.3)" }}
          >
            Tryon History Museum · Admin
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

