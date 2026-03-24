import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NESTPAD_SINGLETON_NEST_ID } from "@/lib/supabase/env";
import { logActivity } from "@/lib/activity/logger";

const DEFAULT_ROOM_ID = "nestpad:notebook:main";

function normalizeRoomId(roomId: unknown) {
  if (typeof roomId !== "string") return DEFAULT_ROOM_ID;
  return roomId.trim() || DEFAULT_ROOM_ID;
}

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
  const roomId = normalizeRoomId(url.searchParams.get("roomId"));

  const supabaseAdmin = createSupabaseAdminClient();

  const { data: note } = await supabaseAdmin
    .from("notebook_notes")
    .select("id,visibility,owner_id")
    .eq("room_id", roomId)
    .maybeSingle();

  if (!note) {
    return NextResponse.json({ ok: false, error: "NOTE_NOT_FOUND" }, { status: 404 });
  }

  const canRead =
    note.visibility === "shared" ||
    (note.visibility === "private" && note.owner_id === user.id);

  if (!canRead) {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }

  // For shared notes: must be a nest member.
  if (note.visibility === "shared") {
    const { data: membership } = await supabaseAdmin
      .from("nest_members")
      .select("id")
      .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!membership) {
      return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
    }
  }

  const { data: versions, error } = await supabaseAdmin
    .from("notebook_note_versions")
    .select("id,created_at,doc_json")
    .eq("note_id", note.id)
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, noteId: note.id, versions: versions ?? [] });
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
    .select("id,visibility,owner_id")
    .eq("room_id", roomId)
    .maybeSingle();

  if (!note) {
    return NextResponse.json({ ok: false, error: "NOTE_NOT_FOUND" }, { status: 404 });
  }

  const canWrite =
    note.visibility === "shared" ||
    (note.visibility === "private" && note.owner_id === user.id);

  if (!canWrite) {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }

  if (note.visibility === "shared") {
    const { data: membership } = await supabaseAdmin
      .from("nest_members")
      .select("id")
      .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!membership) {
      return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
    }
  }

  const { error: insertError } = await supabaseAdmin
    .from("notebook_note_versions")
    .insert({
      note_id: note.id,
      saved_by: user.id,
      doc_json: docJson,
    });

  if (insertError) {
    return NextResponse.json(
      { ok: false, error: insertError.message ?? "SAVE_FAILED" },
      { status: 500 },
    );
  }

  // Log Activity Event
  await logActivity({
    actorId: user.id,
    eventType: "note_edited",
    noteId: note.id,
    metadata: { 
      room_id: roomId 
    }
  });

  // Also persist latest doc snapshot on the main note record.
  await supabaseAdmin
    .from("notebook_notes")
    .update({ doc_json: docJson })
    .eq("id", note.id);

  return NextResponse.json({ ok: true });
}

