import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const token = String(body.token || "");
  // Same 64-hex shape as newsletter tokens; invalid format returns a
  // generic failure so the endpoint can't be used to probe for members.
  if (!/^[a-f0-9]{64}$/.test(token))
    return NextResponse.json(
      { error: "This unsubscribe link is not valid." },
      { status: 400 }
    );

  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("member_email_unsubscribe", {
    p_hash: token,
  });

  if (error || data !== true)
    return NextResponse.json(
      { error: "This unsubscribe link is not valid or has expired." },
      { status: 400 }
    );

  return NextResponse.json({ success: true });
}
