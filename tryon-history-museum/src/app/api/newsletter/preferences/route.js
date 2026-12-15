import { createAdminClient } from "@/lib/supabase/admin";
import { validTopics } from "@/lib/interests.mjs";
import { hashToken } from "@/lib/newsletter.mjs";

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const fail = (status) =>
    Response.json(
      {
        error:
          "Unable to access preferences. Please use your latest email or contact the Museum.",
      },
      { status },
    );
  if (
    typeof body?.token !== "string" ||
    !/^[a-f0-9]{64}$/.test(body.token) ||
    (body.interests !== undefined && !validTopics(body.interests))
  )
    return fail(400);
  const { data, error } = await createAdminClient().rpc("mail_preferences", {
    p_member_token: body.member === true ? body.token : null,
    p_hash: body.member === true ? null : hashToken(body.token),
    p_interests: body.interests ?? null,
  });
  if (error || !data) return fail(error ? 503 : 400);
  return Response.json(
    { success: true, interests: data },
    { headers: { "Cache-Control": "no-store" } },
  );
}
