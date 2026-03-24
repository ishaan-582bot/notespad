import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { NESTPAD_SINGLETON_NEST_ID } from "@/lib/supabase/env";

export type ActivityEventType = 
  | 'note_edited'
  | 'photo_added'
  | 'capsule_sealed'
  | 'capsule_unsealed'
  | 'drawing_saved'
  | 'voice_note_added'
  | 'daily_checkin_answered';

export interface ActivityLogOptions {
  actorId: string;
  eventType: ActivityEventType;
  noteId?: string;
  albumId?: string;
  boardId?: string; // Room ID for drawings
  voiceNoteId?: string;
  capsuleId?: string;
  metadata?: Record<string, any>;
}

/**
 * Centrally log an activity event to the database.
 * Uses the Admin client to ensure events are logged even if RLS is strict on the actor.
 */
export async function logActivity({
  actorId,
  eventType,
  noteId,
  albumId,
  boardId,
  voiceNoteId,
  capsuleId,
  metadata = {},
}: ActivityLogOptions) {
  const supabaseAdmin = createSupabaseAdminClient();

  const { error } = await supabaseAdmin
    .from("activity_events")
    .insert({
      nest_id: NESTPAD_SINGLETON_NEST_ID,
      event_type: eventType,
      actor_id: actorId,
      note_id: noteId,
      album_id: albumId,
      board_id: boardId,
      voice_note_id: voiceNoteId,
      capsule_id: capsuleId,
      metadata,
    });

  if (error) {
    console.error(`[ActivityLogger] Failed to log ${eventType}:`, error.message);
  }
}
