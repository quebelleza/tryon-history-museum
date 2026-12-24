import { Suspense } from "react";
import AdminEmailListSection from "@/components/AdminEmailListSection";

export const metadata = {
  title: "Email List | Tryon History Museum Admin",
};

export default function AdminEmailListPage() {
  return (
    <Suspense>
      <AdminEmailListSection />
    </Suspense>
  );
}
