import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NESTPAD_SINGLETON_NEST_ID } from "@/lib/supabase/env";

const DEFAULT_ROOM_ID = "nestpad:drawing:main";

function getRoomIdFromRequest(req: Request) {
  const url = new URL(req.url);
  return url.searchParams.get("roomId")?.trim() || DEFAULT_ROOM_ID;
}

async function requireNestMember() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { ok: false as const, status: 401, error: "UNAUTHENTICATED" };
  }

  const supabaseAdmin = createSupabaseAdminClient();
  const { data: membership } = await supabaseAdmin
    .from("nest_members")
    .select("id")
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return { ok: false as const, status: 403, error: "FORBIDDEN" };
  }

  return { ok: true as const, user };
}

export async function GET(req: Request) {
  const roomId = getRoomIdFromRequest(req);

  const auth = await requireNestMember();
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status },
    );
  }

  const supabaseAdmin = createSupabaseAdminClient();

  const { data: board } = await supabaseAdmin
    .from("drawing_boards")
    .select("id, scene_json")
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .eq("room_id", roomId)
    .maybeSingle();

  if (board) {
    return NextResponse.json({
      ok: true,
      boardId: board.id as string,
      sceneJson: board.scene_json ?? {},
    });
  }

  // Create the board so the room has something to persist into.
  const { data: inserted, error: insertError } = await supabaseAdmin
    .from("drawing_boards")
    .insert({
      nest_id: NESTPAD_SINGLETON_NEST_ID,
      created_by: auth.user.id,
      title: "Shared Drawing",
      room_id: roomId,
      scene_json: {} as unknown,
    })
    .select("id, scene_json")
    .single();

  if (insertError || !inserted) {
    return NextResponse.json(
      { ok: false, error: insertError?.message ?? "BOARD_CREATE_FAILED" },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    boardId: inserted.id as string,
    sceneJson: inserted.scene_json ?? {},
  });
}

export async function POST(req: Request) {
  const auth = await requireNestMember();
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status },
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    roomId?: string;
    sceneJson?: unknown;
  };

  const roomId = typeof body.roomId === "string" && body.roomId.trim()
    ? body.roomId.trim()
    : DEFAULT_ROOM_ID;

  const sceneJson = body.sceneJson ?? {};

  const supabaseAdmin = createSupabaseAdminClient();

  const { data: board } = await supabaseAdmin
    .from("drawing_boards")
    .select("id")
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .eq("room_id", roomId)
    .maybeSingle();

  if (!board) {
    const { error: insertError } = await supabaseAdmin
      .from("drawing_boards")
      .insert({
        nest_id: NESTPAD_SINGLETON_NEST_ID,
        created_by: auth.user.id,
        title: "Shared Drawing",
        room_id: roomId,
        scene_json: sceneJson as unknown,
      });

    if (insertError) {
      return NextResponse.json(
        { ok: false, error: insertError.message ?? "BOARD_INSERT_FAILED" },
        { status: 500 },
      );
    }
  } else {
    const { error: updateError } = await supabaseAdmin
      .from("drawing_boards")
      .update({ scene_json: sceneJson as unknown })
      .eq("id", board.id);

    if (updateError) {
      return NextResponse.json(
        { ok: false, error: updateError.message ?? "BOARD_UPDATE_FAILED" },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({ ok: true });
}

