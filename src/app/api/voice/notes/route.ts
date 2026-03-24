import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NESTPAD_SINGLETON_NEST_ID, SUPABASE_URL } from "@/lib/supabase/env";
import { logActivity } from "@/lib/activity/logger";

function storagePublicUrl(bucketId: string, storagePath: string) {
  const encodedPath = encodeURIComponent(storagePath);
  return `${SUPABASE_URL}/storage/v1/object/public/${bucketId}/${encodedPath}`;
}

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

  const { data: membership } = await supabaseAdmin
    .from("nest_members")
    .select("id")
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }

  const { data: notes, error } = await supabaseAdmin
    .from("voice_notes")
    .select(
      "id,owner_id,visibility,audio_storage_path,audio_url,duration_seconds,created_at",
    )
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  // Fetch uploader profiles
  const ownerIds = Array.from(
    new Set((notes ?? []).map((n) => n.owner_id).filter(Boolean)),
  );

  const profilesById = new Map<
    string,
    { display_name: string | null; avatar_color: string | null }
  >();
  if (ownerIds.length > 0) {
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id,display_name,avatar_color")
      .in("id", ownerIds);

    (profiles ?? []).forEach((p) => {
      profilesById.set(p.id, {
        display_name: p.display_name,
        avatar_color: p.avatar_color,
      });
    });
  }

  const bucketId = "voice_notes";
  const mapped = (notes ?? []).map((n) => ({
    id: n.id,
    ownerId: n.owner_id,
    visibility: n.visibility,
    audioUrl: n.audio_url || storagePublicUrl(bucketId, n.audio_storage_path),
    durationSeconds: n.duration_seconds,
    createdAt: n.created_at,
    owner: {
      id: n.owner_id,
      ...(profilesById.get(n.owner_id) ?? {}),
    },
  }));

  return NextResponse.json({ ok: true, notes: mapped });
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
  const storagePath = typeof body?.storagePath === "string" ? body.storagePath : "";
  const durationSeconds =
    typeof body?.durationSeconds === "number" ? body.durationSeconds : null;
  const visibility =
    body?.visibility === "private" ? "private" : "shared";

  if (!storagePath) {
    return NextResponse.json({ ok: false, error: "MISSING_STORAGE_PATH" }, { status: 400 });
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

  const bucketId = "voice_notes";
  const audioUrl = storagePublicUrl(bucketId, storagePath);

  const { data: note, error } = await supabaseAdmin
    .from("voice_notes")
    .insert({
      nest_id: NESTPAD_SINGLETON_NEST_ID,
      owner_id: user.id,
      visibility,
      audio_storage_path: storagePath,
      audio_url: audioUrl,
      duration_seconds: durationSeconds,
    })
    .select("id,created_at")
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  // Log Activity Event
  await logActivity({
    actorId: user.id,
    eventType: "voice_note_added",
    voiceNoteId: note.id,
    metadata: { 
      duration_seconds: durationSeconds,
      storage_path: storagePath 
    }
  });

  return NextResponse.json({ ok: true, note });
}

export async function DELETE(req: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 });
  }

  const url = new URL(req.url);
  const noteId = url.searchParams.get("id");
  if (!noteId) {
    return NextResponse.json({ ok: false, error: "MISSING_ID" }, { status: 400 });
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

  const { data: note } = await supabaseAdmin
    .from("voice_notes")
    .select("id,audio_storage_path,owner_id")
    .eq("id", noteId)
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .maybeSingle();

  if (!note) {
    return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
  }

  if (note.owner_id !== user.id) {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }

  if (note.audio_storage_path) {
    await supabaseAdmin.storage.from("voice_notes").remove([note.audio_storage_path]);
  }

  // Delete attachments first
  await supabaseAdmin
    .from("voice_note_attachments")
    .delete()
    .eq("voice_note_id", noteId);

  const { error } = await supabaseAdmin
    .from("voice_notes")
    .delete()
    .eq("id", noteId);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
