import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NESTPAD_SINGLETON_NEST_ID } from "@/lib/supabase/env";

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
  const voiceNoteId = typeof body?.voiceNoteId === "string" ? body.voiceNoteId : "";
  const noteId = typeof body?.noteId === "string" ? body.noteId : "";

  if (!voiceNoteId || !noteId) {
    return NextResponse.json(
      { ok: false, error: "MISSING_FIELDS" },
      { status: 400 },
    );
  }

  const supabaseAdmin = createSupabaseAdminClient();

  const { data: membership } = await supabaseAdmin
    .from("nest_members")
    .select("id")
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }

  // Verify voice note exists and belongs to nest
  const { data: voiceNote } = await supabaseAdmin
    .from("voice_notes")
    .select("id")
    .eq("id", voiceNoteId)
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .maybeSingle();

  if (!voiceNote) {
    return NextResponse.json({ ok: false, error: "VOICE_NOTE_NOT_FOUND" }, { status: 404 });
  }

  // Verify notebook note exists
  const { data: notebookNote } = await supabaseAdmin
    .from("notebook_notes")
    .select("id")
    .eq("id", noteId)
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .maybeSingle();

  if (!notebookNote) {
    return NextResponse.json({ ok: false, error: "NOTEBOOK_NOTE_NOT_FOUND" }, { status: 404 });
  }

  const { data: attachment, error } = await supabaseAdmin
    .from("voice_note_attachments")
    .insert({
      voice_note_id: voiceNoteId,
      attachment_kind: "notebook_note",
      attachment_id: noteId,
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, attachment });
}
