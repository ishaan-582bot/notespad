import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { NESTPAD_SINGLETON_NEST_ID } from "@/lib/supabase/env";

export async function GET() {
  const supabaseAdmin = createSupabaseAdminClient();

  const { count, error } = await supabaseAdmin
    .from("nest_members")
    .select("id", { count: "exact", head: true })
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID);

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 },
    );
  }

  const members = count ?? 0;
  const full = members >= 2;

  return NextResponse.json({ ok: true, members, full });
}

