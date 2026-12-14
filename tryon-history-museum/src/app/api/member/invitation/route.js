import {createAdminClient} from "@/lib/supabase/admin";
import {allowed,claim,claims} from "@/lib/setupWindow.mjs";
import {invitationProof} from "@/lib/invitedMember.mjs";
import {sendLoginInvitation} from "@/lib/sendSetup";
import {listAccounts} from "@/lib/people";

export const dynamic="force-dynamic";
const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const invalid=()=>reply({ok:false},409);

export async function POST(request){
  if(process.env.VERCEL_ENV!=="production" || request.headers.get("x-thm-activate")!=="1")return invalid();
  try{
    const input=await request.json();
    if(!input?.memberId || !["open","replace"].includes(input.action) ||
       !/^[a-f0-9]{64}$/.test(input.proof))return invalid();
    const db=createAdminClient();
    const {data:member,error:readError}=await db.from("members").select("id,email,auth_user_id").eq("id",input.memberId).single();
    if(readError || !member?.email)return invalid();
    let id=input.uid || member.auth_user_id;
    if(!id && input.action==="replace" && ["invite","recovery"].includes(input.type)){
      // Old links didn't carry an account ID.
      const matches=(await listAccounts(db)).filter(u=>u.email?.toLowerCase()===member.email.trim().toLowerCase());
      if(matches.length===1)id=matches[0].id;
    }
    if(typeof id!=="string" || !/^[a-f0-9-]{36}$/i.test(id))return invalid();
    const {data,error}=await db.auth.admin.getUserById(id);
    const user=data?.user;
    if(error || !allowed(user,member,input))return invalid();
    const email=user.email.replace(/[\\%_]/g,c=>"\\"+c);
    const unique=await db.from("members").select("id").ilike("email",email).single();
    const linked=await db.from("members").select("id").eq("auth_user_id",user.id).maybeSingle();
    if(unique.error || unique.data?.id!==member.id || linked.error || (linked.data && linked.data.id!==member.id))return invalid();
    const store=await claims(db);
    if(input.action==="replace"){
      if(!await claim(store,"replace:"+user.id+":"+Math.floor(Date.now()/60000)))return invalid();
      await sendLoginInvitation(db,user,member);
      return reply({ok:true});
    }
    if(!await claim(store,"open:"+input.token))return invalid();
    // Mint a short-lived provider token only after the recipient chooses Continue.
    const generated=await db.auth.admin.generateLink({type:"magiclink",email:user.email});
    const token=generated.data?.properties?.hashed_token;
    if(generated.error || !token || generated.data.user?.id!==user.id)return invalid();
    return reply({token,proof:invitationProof(member.id,user.id,user.email,token)});
  }catch{return invalid();}
}
