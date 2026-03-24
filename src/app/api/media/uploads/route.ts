import { NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NESTPAD_SINGLETON_NEST_ID, SUPABASE_URL } from "@/lib/supabase/env";
import crypto from "crypto";
import { logActivity } from "@/lib/activity/logger";

function storagePublicUrl(bucketId: string, storagePath: string) {
  const encodedPath = encodeURIComponent(storagePath);
  return `${SUPABASE_URL}/storage/v1/object/public/${bucketId}/${encodedPath}`;
}

function toEmojiTags(input: unknown) {
  if (Array.isArray(input)) {
    return input.map((t) => String(t).trim()).filter(Boolean);
  }
  if (typeof input === "string") {
    return input
      .split(/[\s,]+/g)
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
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

  const body = await req.json().catch(() => ({}));
  const albumId = typeof body?.albumId === "string" ? body.albumId : "";
  const storagePath = typeof body?.storagePath === "string" ? body.storagePath : "";
  const mediaKindRaw = body?.mediaKind;
  const caption = typeof body?.caption === "string" ? body.caption.trim() : null;
  const emojiTags = toEmojiTags(body?.emojiTags);

  const mediaKind =
    mediaKindRaw === "video" ? "video" : "image";

  if (!albumId || !storagePath) {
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

  const bucketId = "media";
  const publicUrl = storagePublicUrl(bucketId, storagePath);

  const { data: inserted, error: insertError } = await supabaseAdmin
    .from("media_items")
    .insert({
      album_id: albumId,
      nest_id: NESTPAD_SINGLETON_NEST_ID,
      uploader_id: user.id,
      media_kind: mediaKind,
      caption,
      emoji_tags: emojiTags,
      storage_path: storagePath,
      optimized_url: publicUrl,
      optimized_thumbnail_url: publicUrl,
    })
    .select("id,optimized_url,optimized_thumbnail_url,cloudinary_public_id")
    .single();

  if (insertError || !inserted) {
    return NextResponse.json(
      { ok: false, error: insertError?.message ?? "UPLOAD_COMPLETE_FAILED" },
      { status: 500 },
    );
  }

  // 3. Log Activity Event
  await logActivity({
    actorId: user.id,
    eventType: "photo_added",
    albumId,
    metadata: { 
      media_id: inserted.id,
      media_kind: mediaKind,
      storage_path: storagePath 
    }
  });

  // Cloudinary optimization (best-effort).
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const cloudKey = process.env.CLOUDINARY_API_KEY;
  const cloudSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !cloudKey || !cloudSecret) {
    return NextResponse.json({ ok: true, itemId: inserted.id });
  }

  try {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: cloudKey,
      api_secret: cloudSecret,
    });

    const publicId = `nestpad/${crypto
      .createHash("sha256")
      .update(storagePath)
      .digest("hex")
      .slice(0, 20)}`;

    const resourceType = mediaKind === "video" ? "video" : "image";

    const uploadResult = await cloudinary.uploader.upload(publicUrl, {
      resource_type: resourceType,
      folder: "nestpad",
      public_id: publicId,
      overwrite: true,
      timeout: 60_000,
    });

    const optimizedUrl = cloudinary.url(uploadResult.public_id, {
      resource_type: resourceType,
      transformation: [
        { width: resourceType === "image" ? 1600 : 1280, crop: "limit" },
        { quality: "auto", fetch_format: "auto" },
      ],
    });

    const optimizedThumbnailUrl =
      resourceType === "image"
        ? cloudinary.url(uploadResult.public_id, {
            resource_type: resourceType,
            transformation: [{ width: 420, height: 420, crop: "thumb" }, { quality: "auto", fetch_format: "auto" }],
          })
        : null;

    await supabaseAdmin
      .from("media_items")
      .update({
        optimized_url: optimizedUrl,
        optimized_thumbnail_url: optimizedThumbnailUrl,
        cloudinary_public_id: uploadResult.public_id,
      })
      .eq("id", inserted.id);
  } catch {
    // Ignore optimization errors; the UI can still render the original public URL.
  }

  return NextResponse.json({ ok: true, itemId: inserted.id });
}

