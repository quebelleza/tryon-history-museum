import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {directory} from "@/lib/peopleRules.mjs";
import {redirect} from "next/navigation";
import MemberDashboardSection from "@/components/MemberDashboardSection";
import { BreadcrumbJsonLd } from "@/components/JsonLd";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";

export const metadata = {
  title: "Member Dashboard | Tryon History Museum",
  description: "Your Tryon History Museum membership dashboard.",
};

export default async function MemberDashboardPage() {
  const {data:{user}}=await (await createClient()).auth.getUser();
  if(!user)redirect("/login");
  const db=createAdminClient();
  const m=await db.from("members").select("id,member_label,auth_user_id").eq("auth_user_id",user.id).maybeSingle();
  const v=m.data?await db.from("volunteers").select("member_id,status").eq("member_id",m.data.id):{data:[]};
  if(m.error || v.error)return <main className="p-10">Membership status is temporarily unavailable. Please refresh before renewing.</main>;
  const service=m.data?directory([m.data],v.data,[user])[0].service:null;
  return (
    <main id="main-content" style={{ background: "#1A1311" }}>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", href: "/" },
          { name: "Member Dashboard", href: "/member/dashboard" },
        ]}
      />
      <Nav />
      <MemberDashboardSection service={service} viewerId={user.id} />
      <Footer />
    </main>
  );
}

