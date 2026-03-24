import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NESTPAD_SINGLETON_NEST_ID } from "@/lib/supabase/env";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 });
  }

  const supabaseAdmin = createSupabaseAdminClient();

  // We use admin client because RLS on capsule_payloads hides rows for sealed capsules,
  // but the UI needs to know the payload_kind to show "Locked [Type]"
  const { data: capsules, error } = await supabaseAdmin
    .from("capsules")
    .select(`
      id,
      unlock_at,
      status,
      sealed_message,
      created_by,
      created_at,
      unsealed_at,
      payloads:capsule_payloads (
        id,
        payload_kind,
        payload_id
      )
    `)
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  // Filter payload_id for sealed capsules to be strictly safe if necessary, 
  // though knowing a UUID doesn't grant access if RLS blocks the target table.
  // For now, we return it so the UI can link once unsealed.

  return NextResponse.json({ ok: true, capsules });
}

export async function POST(req: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const { unlockAt, sealedMessage, payloadKind, payloadId } = body;

  if (!unlockAt || !payloadKind || !payloadId) {
    return NextResponse.json({ ok: false, error: "MISSING_FIELDS" }, { status: 400 });
  }

  const supabaseAdmin = createSupabaseAdminClient();

  // Verify membership
  const { data: membership } = await supabaseAdmin
    .from("nest_members")
    .select("id")
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }

  // 1. Create Capsule
  const { data: capsule, error: capsuleError } = await supabaseAdmin
    .from("capsules")
    .insert({
      nest_id: NESTPAD_SINGLETON_NEST_ID,
      created_by: user.id,
      unlock_at: unlockAt,
      sealed_message: sealedMessage,
      status: "sealed",
    })
    .select()
    .single();

  if (capsuleError) {
    return NextResponse.json({ ok: false, error: capsuleError.message }, { status: 500 });
  }

  // 2. Create Payload
  const { error: payloadError } = await supabaseAdmin
    .from("capsule_payloads")
    .insert({
      capsule_id: capsule.id,
      payload_kind: payloadKind,
      payload_id: payloadId,
    });

  if (payloadError) {
    // Attempt to rollback capsule creation? 
    // Simpler here to just return error, but in production use RPC for transactions.
    return NextResponse.json({ ok: false, error: payloadError.message }, { status: 500 });
  }

  // 3. Log Activity Event
  await supabaseAdmin
    .from("activity_events")
    .insert({
      nest_id: NESTPAD_SINGLETON_NEST_ID,
      event_type: "capsule_sealed",
      actor_id: user.id,
      capsule_id: capsule.id,
      metadata: { 
        payload_kind: payloadKind 
      }
    });

  return NextResponse.json({ ok: true, capsule });
}
