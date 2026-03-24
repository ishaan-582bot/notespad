import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NESTPAD_SINGLETON_NEST_ID } from "@/lib/supabase/env";

const AVATAR_PALETTE = [
  "#2d5a27", // forest green
  "#1d4ed8", // blue
  "#a16207", // amber
  "#7c3aed", // violet
  "#db2777", // rose
  "#0ea5e9", // sky
  "#16a34a", // green
];

function hashString(input: string) {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0; // convert to 32-bit
  }
  return Math.abs(hash);
}

function pickAvatarColor(userId: string) {
  const idx = hashString(userId) % AVATAR_PALETTE.length;
  return AVATAR_PALETTE[idx] ?? AVATAR_PALETTE[0];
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

  const body = await req.json().catch(() => ({} as { displayName?: string }));
  const displayName =
    typeof body?.displayName === "string" && body.displayName.trim()
      ? body.displayName.trim()
      : user.email?.split("@")[0] ?? "Nestmate";

  const avatarColor = pickAvatarColor(user.id);

  const supabaseAdmin = createSupabaseAdminClient();

  // Ensure profile exists (auto-assign avatar color).
  await supabaseAdmin.from("profiles").upsert(
    {
      id: user.id,
      display_name: displayName,
      avatar_color: avatarColor,
      timezone: "UTC",
    },
    { onConflict: "id" },
  );

  // Enrollment is idempotent.
  const { data: existing } = await supabaseAdmin
    .from("nest_members")
    .select("id")
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    const { error: enrollError } = await supabaseAdmin
      .from("nest_members")
      .insert({ nest_id: NESTPAD_SINGLETON_NEST_ID, user_id: user.id });

    if (enrollError) {
      const msg = enrollError.message ?? "";
      if (msg.includes("This nest is full")) {
        // Enforce "only two accounts": delete the third user immediately.
        try {
          await supabaseAdmin.auth.admin.deleteUser(user.id);
        } catch {
          // Best-effort; enrollment already failed, and client will show the
          // "nest is full" message.
        }

        return NextResponse.json(
          { ok: false, reason: "NEST_FULL", message: "This nest is full" },
          { status: 409 },
        );
      }

      return NextResponse.json(
        { ok: false, error: enrollError.message ?? "ENROLL_FAILED" },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({ ok: true, enrolled: true });
}

