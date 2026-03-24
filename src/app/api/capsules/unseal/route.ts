import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { NESTPAD_SINGLETON_NEST_ID } from "@/lib/supabase/env";

/**
 * Cron-style endpoint to unseal capsules that have reached their unlock date.
 * In a real app, you'd secure this with a secret header from Vercel Cron.
 */
export async function POST(req: Request) {
  // Optional: check for a cron secret header
  // const authHeader = req.headers.get('Authorization');
  // if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) return ...

  const supabaseAdmin = createSupabaseAdminClient();

  const now = new Date().toISOString();

  // 1. Find sealed capsules that are ready to unlock
  const { data: readyToUnlock, error: findError } = await supabaseAdmin
    .from("capsules")
    .select("id, created_by")
    .eq("nest_id", NESTPAD_SINGLETON_NEST_ID)
    .eq("status", "sealed")
    .lte("unlock_at", now);

  if (findError) {
    return NextResponse.json({ ok: false, error: findError.message }, { status: 500 });
  }

  if (!readyToUnlock || readyToUnlock.length === 0) {
    return NextResponse.json({ ok: true, count: 0 });
  }

  const idsToUnlock = readyToUnlock.map((c) => c.id);

  // 2. Perform the update
  const { error: updateError } = await supabaseAdmin
    .from("capsules")
    .update({ 
      status: "unsealed",
      unsealed_at: now
    })
    .in("id", idsToUnlock);

  if (updateError) {
    return NextResponse.json({ ok: false, error: updateError.message }, { status: 500 });
  }

  // 3. Log activity events for each unsealed capsule
  // Note: For large batches this should be a bulk insert.
  const eventsToInsert = readyToUnlock.map((c) => ({
    nest_id: NESTPAD_SINGLETON_NEST_ID,
    event_type: "capsule_unsealed",
    actor_id: c.created_by, // Original creator logs the unseal feed item
    capsule_id: c.id,
    metadata: { unsealed_at: now }
  }));

  const { error: eventError } = await supabaseAdmin
    .from("activity_events")
    .insert(eventsToInsert);

  if (eventError) {
    console.error("Failed to log activity events for unsealing:", eventError);
    // Continue anyway as the primary update succeeded
  }

  return NextResponse.json({ ok: true, count: readyToUnlock.length });
}
