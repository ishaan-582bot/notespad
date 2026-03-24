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

  // Get drawing board for this nest to filter assets
  const { data: board } = await supabaseAdmin
    .from("drawing_boards")
    .select("id")
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .maybeSingle();

  if (!board) {
    return NextResponse.json({ ok: true, assets: [] });
  }

  const { data: assets, error } = await supabaseAdmin
    .from("drawing_assets")
    .select("id,board_id,asset_type,storage_path,optimized_url,created_by,created_at")
    .eq("board_id", board.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  // Map to public URLs
  const bucketId = "drawing_assets";
  const mapped = (assets ?? []).map((a) => ({
    id: a.id,
    type: a.asset_type,
    publicUrl: a.optimized_url || storagePublicUrl(bucketId, a.storage_path),
    createdAt: a.created_at,
    createdBy: a.created_by,
  }));

  return NextResponse.json({ ok: true, assets: mapped });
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
  const boardId = typeof body?.boardId === "string" ? body.boardId : "";
  const storagePath = typeof body?.storagePath === "string" ? body.storagePath : "";
  const assetType = body?.assetType === "pdf" ? "pdf" : "png";

  if (!boardId || !storagePath) {
    return NextResponse.json({ ok: false, error: "MISSING_FIELDS" }, { status: 400 });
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

  // Verify board belongs to the nest
  const { data: board } = await supabaseAdmin
    .from("drawing_boards")
    .select("id")
    .eq("id", boardId)
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .maybeSingle();

  if (!board) {
    return NextResponse.json({ ok: false, error: "BOARD_NOT_FOUND" }, { status: 404 });
  }

  const bucketId = "drawing_assets";
  const publicUrl = storagePublicUrl(bucketId, storagePath);

  const { data: asset, error } = await supabaseAdmin
    .from("drawing_assets")
    .insert({
      board_id: boardId,
      asset_type: assetType,
      storage_path: storagePath,
      optimized_url: publicUrl,
      created_by: user.id,
    })
    .select("id,asset_type,storage_path,optimized_url,created_at,created_by")
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  // Log Activity Event
  await logActivity({
    actorId: user.id,
    eventType: "drawing_saved",
    boardId: boardId,
    metadata: { 
      asset_id: asset.id,
      asset_type: assetType,
      storage_path: storagePath 
    }
  });

  return NextResponse.json({
    ok: true,
    asset: {
      id: asset.id,
      type: asset.asset_type,
      publicUrl: asset.optimized_url,
      createdAt: asset.created_at,
      createdBy: asset.created_by,
    },
  });
}
