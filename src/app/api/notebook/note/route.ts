import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  NESTPAD_SINGLETON_NEST_ID,
} from "@/lib/supabase/env";

const DEFAULT_ROOM_ID = "nestpad:notebook:main";

export async function GET(req: Request) {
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

  const url = new URL(req.url);
  const roomId = url.searchParams.get("roomId")?.trim() || DEFAULT_ROOM_ID;

  const supabaseAdmin = createSupabaseAdminClient();

  // Must be a nest member
  const { data: membership } = await supabaseAdmin
    .from("nest_members")
    .select("id")
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json(
      { ok: false, error: "FORBIDDEN" },
      { status: 403 },
    );
  }

  const { data: note } = await supabaseAdmin
    .from("notebook_notes")
    .select("id,visibility")
    .eq("room_id", roomId)
    .maybeSingle();

  if (note) {
    return NextResponse.json({ ok: true, noteId: note.id, visibility: note.visibility });
  }

  const { data: inserted, error: insertError } = await supabaseAdmin
    .from("notebook_notes")
    .insert({
      nest_id: NESTPAD_SINGLETON_NEST_ID,
      owner_id: user.id,
      title: "Shared Note",
      visibility: "shared",
      room_id: roomId,
      doc_json: {},
    })
    .select("id,visibility")
    .single();

  if (insertError || !inserted) {
    return NextResponse.json(
      { ok: false, error: insertError?.message ?? "NOTE_CREATE_FAILED" },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    noteId: inserted.id,
    visibility: inserted.visibility,
  });
}

