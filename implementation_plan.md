# Complete Media Albums + Implement Voice Notes

Continue NestPad development by finishing the in-progress media-albums feature and implementing the new voice-notes feature (no Whisper transcription).

## User Review Required

> [!IMPORTANT]
> The build plan's `voice-notes-whisper` todo will be renamed to `voice-notes` and all Whisper/transcription references removed. Voice notes will record audio only — no transcription.

> [!NOTE]
> A new Supabase storage bucket `voice_notes` needs to be created. This requires running a new SQL migration against your Supabase instance.

---

## Proposed Changes

### Media Albums — Polish (currently ~80% built)

The album page, grid/timeline views, upload flow, and Cloudinary pipeline all exist and work. These changes complete the feature:

#### [MODIFY] [AlbumPage](file:///c:/Users/mecha/nestpad/src/app/album/page.tsx)
- Add **lightbox modal** — click any grid/timeline item → fullscreen overlay with large image/video, caption, emoji tags, uploader info, timestamp
- Add **delete button** in lightbox (calls `DELETE /api/media/items`)
- Add **inline edit** for caption + emoji tags in lightbox (calls `PATCH /api/media/items`)
- Better empty state messaging

#### [MODIFY] [MediaGrid](file:///c:/Users/mecha/nestpad/src/components/media/MediaGrid.tsx)
- Wire `onClick` handler to open lightbox (callback prop from parent)
- Add hover overlay with uploader name + timestamp

#### [MODIFY] [MediaTimeline](file:///c:/Users/mecha/nestpad/src/components/media/MediaTimeline.tsx)
- Wire `onClick` handler to open lightbox
- Add date grouping headers (group items by day)

#### [MODIFY] [media/items API](file:///c:/Users/mecha/nestpad/src/app/api/media/items/route.ts)
- Add `DELETE` handler — delete from `media_items` table + remove from Supabase Storage
- Add `PATCH` handler — update caption and emoji tags

---

### Voice Notes — New Feature

#### [NEW] [voice/notes API](file:///c:/Users/mecha/nestpad/src/app/api/voice/notes/route.ts)
- [GET](file:///c:/Users/mecha/nestpad/src/app/api/media/albums/route.ts#6-45) — list voice notes for the nest (with uploader profiles)
- [POST](file:///c:/Users/mecha/nestpad/src/app/api/media/uploads/route.ts#26-155) — create voice note record after audio upload to Supabase Storage

#### [NEW] [voice/notes/attach API](file:///c:/Users/mecha/nestpad/src/app/api/voice/notes/attach/route.ts)
- [POST](file:///c:/Users/mecha/nestpad/src/app/api/media/uploads/route.ts#26-155) — attach a voice note to a notebook page (creates `voice_note_attachments` row)

#### [NEW] [VoiceRecorder component](file:///c:/Users/mecha/nestpad/src/components/voice/VoiceRecorder.tsx)
- MediaRecorder API integration for browser audio capture
- Live **waveform visualizer** using `AnalyserNode` + canvas drawing
- Shows recording duration timer
- On stop: uploads audio blob to Supabase Storage, calls API to save metadata

#### [NEW] [VoicePlayer component](file:///c:/Users/mecha/nestpad/src/components/voice/VoicePlayer.tsx)
- Simple audio player with play/pause, seek bar, and duration display
- Waveform visualizer from pre-analyzed audio data

#### [MODIFY] [VoicePage](file:///c:/Users/mecha/nestpad/src/app/voice/page.tsx)
- Replace stub with full implementation:
  - VoiceRecorder at top for new recordings
  - List of existing voice notes with VoicePlayer
  - Show who recorded each note, when, and duration
  - Attach-to-notebook-page button with page selector modal

#### [NEW] [storage migration](file:///c:/Users/mecha/nestpad/supabase/migrations/0003_voice_notes_storage.sql)
- Create `voice_notes` storage bucket
- Add RLS policies for nest member read/write access

---

### Build Plan Update

#### [MODIFY] [nestpad_build_ae58d264.plan.md](file:///c:/Users/mecha/nestpad/nestpad_build_ae58d264.plan.md)
- Rename `voice-notes-whisper` → `voice-notes`
- Update description to remove Whisper/transcription references
- Mark `media-albums` as completed after implementation

---

## Verification Plan

### Automated Tests
- **Build check**: `npm run build` — must pass with zero errors

### Manual Verification
1. **Album page** — open `/album` in browser, verify grid/timeline toggle works, upload a test image, click the item to open lightbox, verify caption editing and delete work
2. **Voice page** — open `/voice`, click record to start audio capture, verify waveform animation plays, stop recording, verify the voice note appears in the list, click play to hear playback
