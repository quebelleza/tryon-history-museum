import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {attachInvitation} from "@/lib/invitedMember.mjs";

export async function POST(request){
  const fail=()=>NextResponse.json({linked:false},{status:409});
  if(request.headers.get("x-thm-activate")!=="1")return fail();
  try{
    const {data:{user}}=await (await createClient()).auth.getUser();
    if(!user)return fail();
    const linked=await attachInvitation(createAdminClient(),user,await request.json());
    return linked?NextResponse.json({linked:true}):fail();
  }catch{return fail();}
}
