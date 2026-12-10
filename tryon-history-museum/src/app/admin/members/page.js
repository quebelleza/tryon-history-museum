import { Suspense } from "react";
import AdminMembersSection from "@/components/AdminMembersSection";

export const metadata = {
  title: "All Members | Admin | Tryon History Museum",
};

export default function AdminMembersPage() {
  return (
    <Suspense>
      <AdminMembersSection />
    </Suspense>
  );
}
