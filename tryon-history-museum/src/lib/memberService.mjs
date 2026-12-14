// Service is independent of payments and login grants. A board seat itself
// supplies volunteer status, even if there is no application or login.
export function serviceSnapshot(row) {
  return {
    kind: row.board ? "board" : row.service ? "active" :
      row.volunteers.some(v=>v.status==="inactive") ? "inactive" : "none",
    login: row.member.auth_user_id || null,
    updated: row.user?.updated_at || null,
    volunteers: row.volunteers.map(v=>[v.id,v.status]),
    email: row.member.email
  };
}

export function roster(rows, {status,area,search}={}) {
  const list=[];
  for (const {member:m,board,volunteers} of rows) {
    if (!board && !volunteers.length) continue;
    const existing=volunteers.find(v=>v.status==="active") || volunteers[0];
    const entry={...existing,board,member_id:m?.id || null};
    if (m) {
      entry.full_name=[m.first_name,m.last_name].filter(Boolean).join(" ") || existing?.full_name;
      entry.email=m.email || existing?.email;
      entry.phone=m.phone || existing?.phone;
    }
    if (board) entry.status="active";
    entry.volunteer_areas=[...new Set(volunteers.flatMap(v=>v.volunteer_areas || []))];
    if (status && entry.status!==status) continue;
    if (area && !entry.volunteer_areas.includes(area)) continue;
    if (search && ![entry.full_name,entry.email].some(s=>s?.toLowerCase().includes(search.trim().toLowerCase()))) continue;
    list.push(entry);
  }
  return list.sort((a,b)=>(b.created_at || "").localeCompare(a.created_at || "") ||
    (a.full_name || "").localeCompare(b.full_name || ""));
}

const norm=s=>(s || "").trim().toLowerCase();
export async function setService(db,rows,id,kind,expected) {
  const row=rows.find(r=>r.member?.id===id);
  const changed="The record changed. Refresh and review it before saving.";
  if (!row || JSON.stringify(serviceSnapshot(row))!==JSON.stringify(expected)) return changed;
  const {member:m,user,board,volunteers}=row;
  if (m.auth_user_id && !user) return "Check the missing login in People & Permissions.";
  if (!["board","active","inactive","none"].includes(kind)) return "Choose a service role.";
  if (kind===expected.kind) return null;
  if (kind==="none" && volunteers.length) return "Choose Inactive volunteer to keep the volunteer history.";
  if (kind==="active" || kind==="inactive") {
    if (volunteers.length>1) return "Multiple volunteer records are linked. Review them in Volunteers first.";
    const v=volunteers[0];
    if (v && v.status!==kind) {
      const saved=await db.from("volunteers").update({status:kind}).eq("id",v.id)
        .eq("member_id",id).eq("status",v.status).select("id").single();
      if (saved.error || !saved.data) return changed;
    } else if (!v) {
      // The insert trigger uses the exact member email. Never guess a link
      // for a shared address or silently claim an unlinked application.
      const email=norm(m.email);
      if (!email && rows.some(r=>r.member && r.member.id!==id && r.member.email===""))
        return "Review the member with a blank email before linking a volunteer.";
      if (email && rows.some(r=>r!==row && (norm(r.member?.email)===email ||
        r.volunteers.some(other=>norm(other.email)===email))))
        return "Another record uses this email. Check Members and Volunteers before continuing.";
      // Both tables use UUIDs. Reusing the member UUID makes concurrent
      // attempts to create this person's first volunteer record idempotent.
      const result=await db.from("volunteers").insert({id,member_id:id,email:m.email || "",
        full_name:[m.first_name,m.last_name].filter(Boolean).join(" "),phone:m.phone || "",
        volunteer_areas:[],status:email ? kind : "inactive"}).select("member_id").single();
      // The legacy BEFORE INSERT trigger clears member_id for a null
      // email. Finish linking our own staged row by UUID, never by name.
      if (!email && !result.error && result.data) {
        let link=db.from("volunteers").update({member_id:id,status:kind}).eq("id",id).eq("email","");
        link=result.data.member_id===null ? link.is("member_id",null) : link.eq("member_id",id);
        const linked=await link.select("member_id").single();
        if (!linked.error && linked.data?.member_id===id) return await finishBoard();
        return "Check the inactive volunteer record before trying again.";
      }
      if (result.error || result.data?.member_id!==id) return "Could not confirm the volunteer link. Refresh and check Volunteers.";
    }
  }
  return finishBoard();

  async function finishBoard() {
    if (board === (kind==="board")) return null;
    const next=kind==="board";
    const meta=user?.app_metadata || {};
    const update={thm_board:next};
    if (!next && meta.role==="board_member") Object.assign(update,{role:"member",thm_finance:false});
    const saved=user ? await db.auth.admin.updateUserById(user.id,{app_metadata:update}) :
      await db.from("members").update({member_label:next?"board_member":"member"})
        .eq("id",id).is("auth_user_id",null).select("id").single();
    if (saved.error || !saved.data) return "Board service could not be confirmed. Refresh and check both service and access before retrying.";
    return null;
  }
}
