import { NextResponse } from "next/server";
import crypto from "crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NESTPAD_SINGLETON_NEST_ID } from "@/lib/supabase/env";

const DEFAULT_ROOM_ID = "nestpad:notebook:main";

function normalizeRoomId(roomId: unknown) {
  if (typeof roomId !== "string") return DEFAULT_ROOM_ID;
  return roomId.trim() || DEFAULT_ROOM_ID;
}

export async function POST(req: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json(
      { ok: false, error: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  const body = await req.json().catch(() => ({} as { roomId?: string; docJson?: unknown }));
  const roomId = normalizeRoomId(body?.roomId);
  const docJson = body?.docJson;

  if (!docJson) {
    return NextResponse.json({ ok: false, error: "MISSING_DOC" }, { status: 400 });
  }

  const supabaseAdmin = createSupabaseAdminClient();

  const { data: note } = await supabaseAdmin
    .from("notebook_notes")
    .select("id,visibility")
    .eq("room_id", roomId)
    .maybeSingle();

  if (!note) {
    return NextResponse.json({ ok: false, error: "NOTE_NOT_FOUND" }, { status: 404 });
  }

  if (note.visibility !== "shared") {
    return NextResponse.json(
      { ok: false, error: "ONLY_SHARED_NOTES_CAN_BE_SHARED" },
      { status: 403 },
    );
  }

  // Ensure requester is a nest member.
  const { data: membership } = await supabaseAdmin
    .from("nest_members")
    .select("id")
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }

  const token = crypto.randomBytes(24).toString("base64url");

  const { error: insertError } = await supabaseAdmin
    .from("notebook_share_links")
    .insert({
      note_id: note.id,
      token,
      doc_json: docJson,
      created_by: user.id,
    });

  if (insertError) {
    return NextResponse.json(
      { ok: false, error: insertError.message ?? "SHARE_FAILED" },
      { status: 500 },
    );
  }

  const sharePath = `/share/${token}`;
  return NextResponse.json({ ok: true, token, sharePath });
}

