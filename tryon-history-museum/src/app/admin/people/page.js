import {holdReason} from "@/lib/invitations.mjs";
import { redirect } from "next/navigation";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { people } from "@/lib/people";
import Invitations from "./Invitations";
import People from "./People";

export const metadata = {title:"People & Permissions | Tryon History Museum"};
export default async function Page({searchParams}) {
  const viewer = await verifyAdmin();
  if (!viewer.isPrimary) redirect("/admin/dashboard");
  let rows;
  try {
    rows = await people(createAdminClient(),viewer.isAdmin);
  } catch {
    return <p role="alert" className="p-10">We couldn’t verify the directory. Refresh before making any changes.</p>;
  }
  const contacts = rows.map(row=>{
    const {member:m,board,user,setup,status,service,volunteers}=row;
    const meta = user?.app_metadata || {};
    return {
      ...(viewer.isAdmin ? {hold:holdReason(row)} : {}),
      id:m?.id || null, name:m ? [m.first_name,m.last_name].filter(Boolean).join(" ") : volunteers[0].full_name,
      email:m?.email || volunteers[0]?.email || "", board, status, service,
      donor:m?.donor_class || m?.donor_level || "none",
      volunteers:volunteers.map(v=>({id:v.id,status:v.status,docent:v.volunteer_areas?.includes("docent") || false})),
      ...(viewer.isAdmin && m ? {account:{
        invitation:row.invitation || null, setup:setup || null, id:user?.id || null, updated:user?.updated_at || null, login:user?.email || "",
        missing:Boolean(m.auth_user_id && !user), self:viewer.user.id===user?.id,
        role:meta.role || "member", finance:meta.role==="board_member" && meta.thm_finance===true
      }} : {})
    };
  }).sort((a,b)=>a.name.localeCompare(b.name));
  if(viewer.isAdmin && searchParams.task==="invitations")
    return <Invitations rows={contacts} live={process.env.VERCEL_ENV==="production"}/>;
  return <People live={process.env.VERCEL_ENV==="production"} rows={contacts} admin={viewer.isAdmin} initial={searchParams.id || ""}/>;
}
