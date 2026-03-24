import { Liveblocks } from "@liveblocks/node";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NESTPAD_SINGLETON_NEST_ID } from "@/lib/supabase/env";

export async function POST(req: Request) {
  const liveblocksSecret = process.env.LIVEBLOCKS_SECRET_KEY;
  if (!liveblocksSecret) {
    return NextResponse.json(
      { ok: false, error: "Missing LIVEBLOCKS_SECRET_KEY" },
      { status: 500 },
    );
  }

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

  const { room } = await req.json().catch(() => ({} as { room?: string }));
  const roomId = typeof room === "string" && room.trim() ? room.trim() : "notebook:main";

  const supabaseAdmin = createSupabaseAdminClient();

  // Only nest members can access notebook rooms.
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

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("display_name, avatar_color")
    .eq("id", user.id)
    .maybeSingle();

  const displayName =
    profile?.display_name ?? user.email?.split("@")[0] ?? "Nestmate";

  const avatarColor = profile?.avatar_color ?? "#2d5a27";

  const liveblocks = new Liveblocks({ secret: liveblocksSecret });
  const session = liveblocks.prepareSession(user.id, {
    userInfo: {
      name: displayName,
      color: avatarColor,
    },
  });

  // Give enough permissions for collaboration + presence.
  session.allow(roomId, session.READ_ACCESS);
  session.allow(roomId, session.FULL_ACCESS);

  const authResponse = await session.authorize();

  if (authResponse.error) {
    return NextResponse.json(
      { ok: false, error: authResponse.error.message },
      { status: authResponse.status ?? 500 },
    );
  }

  let token: string | undefined;
  try {
    const parsed = JSON.parse(authResponse.body) as { token?: string };
    token = parsed.token;
  } catch {
    token = undefined;
  }

  if (!token) {
    return NextResponse.json(
      { ok: false, error: "Failed to create Liveblocks token" },
      { status: 500 },
    );
  }

  return NextResponse.json({ token });
}

