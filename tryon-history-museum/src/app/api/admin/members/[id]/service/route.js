import {NextResponse} from "next/server";
import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {createAdminClient} from "@/lib/supabase/admin";
import {people} from "@/lib/people";
import {setService} from "@/lib/memberService.mjs";

export async function POST(request,{params}) {
  const viewer=await verifyAdmin();
  if (!viewer.isPrimary || request.headers.get("x-thm-access")!=="1")
    return NextResponse.json({error:"Primary administrator required."},{status:403});
  const {id}=await params;
  const body=await request.json().catch(()=>null);
  const db=createAdminClient();
  const error=await setService(db,await people(db),id,body?.kind,body?.expected);
  return error ? NextResponse.json({error},{status:409}) : NextResponse.json({success:true});
}
