import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NESTPAD_SINGLETON_NEST_ID, SUPABASE_URL } from "@/lib/supabase/env";

const DEFAULT_LIMIT = 100;

function storagePublicUrl(bucketId: string, storagePath: string) {
  // Supabase Storage public URL format
  const encodedPath = encodeURIComponent(storagePath);
  return `${SUPABASE_URL}/storage/v1/object/public/${bucketId}/${encodedPath}`;
}

export async function GET(req: Request) {
  const supabase = createSupabaseServerClient();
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
  const albumId = url.searchParams.get("albumId");
  const limit = Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT);

  if (!albumId) {
    return NextResponse.json({ ok: false, error: "MISSING_ALBUM_ID" }, { status: 400 });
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

  const { data: items, error } = await supabaseAdmin
    .from("media_items")
    .select(
      "id,media_kind,caption,emoji_tags,storage_path,optimized_url,optimized_thumbnail_url,uploader_id,created_at",
    )
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .eq("album_id", albumId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const uploaderIds = Array.from(
    new Set((items ?? []).map((i) => i.uploader_id).filter(Boolean)),
  );

  const profilesById = new Map<
    string,
    {
      display_name: string | null;
      avatar_color: string | null;
      avatar_image_path: string | null;
    }
  >();
  if (uploaderIds.length > 0) {
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id,display_name,avatar_color,avatar_image_path")
      .in("id", uploaderIds);

    (profiles ?? []).forEach((p) => {
      profilesById.set(p.id, {
        display_name: p.display_name,
        avatar_color: p.avatar_color,
        avatar_image_path: p.avatar_image_path,
      });
    });
  }

  const bucketId = "media";

  const mapped = (items ?? []).map((i) => {
    const baseUrl = storagePublicUrl(bucketId, i.storage_path);
    return {
      id: i.id,
      mediaKind: i.media_kind,
      caption: i.caption,
      emojiTags: i.emoji_tags,
      storagePath: i.storage_path,
      optimizedUrl: i.optimized_url ?? baseUrl,
      optimizedThumbnailUrl: i.optimized_thumbnail_url ?? baseUrl,
      createdAt: i.created_at,
      uploader: {
        id: i.uploader_id,
        ...(profilesById.get(i.uploader_id) ?? {}),
      },
    };
  });

  return NextResponse.json({ ok: true, items: mapped });
}

