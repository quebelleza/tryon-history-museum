import {createHmac,timingSafeEqual} from "node:crypto";

export function invitationProof(memberId,userId,email,token){
  return createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY)
    .update(JSON.stringify(["thm-member-v1",String(memberId),userId,email.trim().toLowerCase(),token]))
    .digest("hex");
}

export async function attachInvitation(db,user,{memberId,token,proof}){
  if(!user?.id || !user.email_confirmed_at || !user.email || !memberId || !token ||
      typeof proof!=="string" || !/^[a-f0-9]{64}$/.test(proof))return false;
  const expected=invitationProof(memberId,user.id,user.email,token);
  if(!timingSafeEqual(Buffer.from(proof),Buffer.from(expected)))return false;
  const email=user.email.trim().toLowerCase();
  const escaped=email.replace(/[\\%_]/g,c=>"\\"+c);
  const [match,linked]=await Promise.all([
    db.from("members").select("id,email,auth_user_id").ilike("email",escaped).single(),
    db.from("members").select("id").eq("auth_user_id",user.id).maybeSingle()
  ]);
  const m=match.data;
  if(match.error || linked.error || !m || String(m.id)!==String(memberId) ||
     m.email.trim().toLowerCase()!==email || (linked.data && linked.data.id!==m.id))return false;
  if(m.auth_user_id)return m.auth_user_id===user.id;
  const saved=await db.from("members").update({auth_user_id:user.id})
    .eq("id",m.id).eq("email",m.email).is("auth_user_id",null).select("id").single();
  return !saved.error && saved.data?.id===m.id;
}
