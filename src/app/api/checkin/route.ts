import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NESTPAD_SINGLETON_NEST_ID } from "@/lib/supabase/env";
import { logActivity } from "@/lib/activity/logger";

const PROMPTS = [
  "What's one thing your partner did recently that made you smile?",
  "What are you most looking forward to this weekend?",
  "Describe your current mood using only three words.",
  "What's a small win you had today?",
  "If we could teleport anywhere for dinner tonight, where would it be?",
  "What song is currently stuck in your head?",
  "What's one thing you're grateful for about our shared space?",
  "What's a dream you had recently?",
  "What's the best thing you ate this week?",
  "If you could buy one thing for the nest right now, what would it be?",
];

function getDailyPrompt(dateStr: string) {
  // Simple hash to pick a prompt deterministically
  const hash = dateStr.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return PROMPTS[hash % PROMPTS.length];
}

export async function GET(req: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 });
  }

  const url = new URL(req.url);
  // Default to today in UTC for consistency
  const dateStr = url.searchParams.get("date") || new Date().toISOString().split("T")[0];
  const prompt = getDailyPrompt(dateStr);

  const supabaseAdmin = createSupabaseAdminClient();

  // Fetch all check-ins for this date in the nest
  const { data: checkins, error } = await supabaseAdmin
    .from("daily_checkins")
    .select("id, user_id, answer, created_at, prompt")
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .eq("prompt_date", dateStr);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  // Determine if we should reveal partner's answer
  // Logic: Reveal if both have answered OR if the day has passed
  const todayStr = new Date().toISOString().split("T")[0];
  const isPast = todayStr > dateStr;
  
  const myCheckin = checkins?.find(c => c.user_id === user.id);
  const partnerCheckin = checkins?.find(c => c.user_id !== user.id);
  
  const bothAnswered = !!(myCheckin && partnerCheckin);
  const shouldReveal = isPast || bothAnswered;

  return NextResponse.json({
    ok: true,
    date: dateStr,
    prompt: checkins?.[0]?.prompt || prompt,
    myAnswer: myCheckin?.answer || null,
    partnerAnswer: shouldReveal ? partnerCheckin?.answer : (partnerCheckin ? "[PENDING]" : null),
    revealed: shouldReveal,
    partnerResponded: !!partnerCheckin
  });
}

export async function POST(req: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const answer = typeof body?.answer === "string" ? body.answer.trim() : "";
  const dateStr = typeof body?.date === "string" ? body.date : new Date().toISOString().split("T")[0];

  if (!answer) {
    return NextResponse.json({ ok: false, error: "MISSING_ANSWER" }, { status: 400 });
  }

  const prompt = getDailyPrompt(dateStr);
  const supabaseAdmin = createSupabaseAdminClient();

  // Upsert the check-in
  const { data, error } = await supabaseAdmin
    .from("daily_checkins")
    .upsert({
      nest_id: NESTPAD_SINGLETON_NEST_ID,
      user_id: user.id,
      prompt_date: dateStr,
      prompt,
      answer
    }, { onConflict: "nest_id,user_id,prompt_date" })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  // Log Activity
  await logActivity({
    actorId: user.id,
    eventType: "daily_checkin_answered",
    metadata: { date: dateStr }
  });

  return NextResponse.json({ ok: true, checkin: data });
}
