---
name: NestPad Build
overview: Create a warm, two-person NestPad app with Supabase Auth + RLS, Liveblocks realtime collaboration for the notebook and multiplayer drawing, Supabase Storage/Cloudinary media, OpenAI Whisper transcription for voice notes, time capsules with scheduled unsealing, and a shared activity feed. Provide the full project structure, Supabase schema, env var setup, and a step-by-step README.
todos:
  - id: project-scaffold
    content: Create Next.js (App Router) + Tailwind + DM Sans/DM Serif Display theme + responsive layout/nav components.
    status: completed
  - id: supabase-schema
    content: "Write Supabase SQL migration: enums, tables (profiles/pair_nests/nest_members/notebook/media/drawing/voice/capsules/activity/daily_checkins), indexes, and RLS policies."
    status: completed
  - id: auth-enrollment
    content: "Implement two-person enrollment enforcement: preflight capacity check + server-side membership creation + graceful “nest is full” error handling."
    status: completed
  - id: liveblocks-tiptap
    content: Integrate Liveblocks collaboration with TipTap for notebook editing and presence/cursors.
    status: completed
  - id: notebook-versions-share
    content: Add version snapshots (last 10) and external read-only share links with token-based RLS and a read-only route.
    status: completed
  - id: media-albums
    content: Implement albums + storage uploads + Cloudinary optimization pipeline; render grid/timeline views with caption/emoji tags.
    status: in_progress
  - id: excalidraw-liveblocks
    content: Embed Excalidraw with Liveblocks multiplayer; implement export to PNG/PDF and persist latest scene.
    status: completed
  - id: drawing-embed
    content: Add ability to embed saved drawings inside notebook pages (TipTap embed node + asset reference storage).
    status: pending
  - id: voice-notes-whisper
    content: Add in-app audio recorder, upload audio, trigger Whisper transcription with word timestamps, and render interactive transcript seeking.
    status: pending
  - id: time-capsule-cron
    content: Implement capsule creation/sealed UI + Vercel Cron unsealing job + realtime activity events and countdown display.
    status: pending
  - id: activity-feed
    content: Build realtime activity feed UI and event writers from notebook/media/drawing/voice/capsules mutations.
    status: pending
  - id: daily-checkin
    content: Implement daily check-in prompt, private answers per user, midnight reveal behavior using user-local timezone, and archive browsing.
    status: pending
  - id: polish-mobile-a11y
    content: Finalize dark mode, framer-motion page transitions, touch target sizing, keyboard accessibility for editors, and performance tuning for realtime rooms.
    status: pending
isProject: false
---

## Assumptions (from your answers)

- Single singleton “nest” for exactly 2 Supabase Auth users.
- Notebook uses TipTap + Liveblocks (Yjs/Tiptap collaboration via Liveblocks’ recommended setup).
- Multiplayer drawing uses Excalidraw embedded with Liveblocks collaboration.
- Time Capsule alerts are in-app/realtime only (no server-sent browser push), using Supabase realtime + UI toasts.
- Daily check-in + capsule countdown use `userLocal` timezone (each user sees reveal after their local midnight; data is stored by `date`).

## High-level architecture

```mermaid
flowchart LR
  UserUI[Client UI (Next.js + Tailwind + Framer Motion)] --> Auth[Supabase Auth]
  UserUI --> SupabaseDB[(Supabase Postgres)]
  UserUI --> Storage[Supabase Storage]
  Storage --> Cloudinary[Cloudinary (optimize media)]

  UserUI --> Liveblocks[Liveblocks (Realtime rooms)]
  Liveblocks --> Notebook[TipTap Collaboration Cursor + Text sync]
  Liveblocks --> Drawing[Excalidraw Collaboration Sync]

  Storage --> EdgeTranscribe[Edge Function: Whisper transcription]
  EdgeTranscribe --> SupabaseDB

  Cron[Scheduled job (Vercel Cron)] --> EdgeUnseal[Edge Function/API: unseal capsules]
  EdgeUnseal --> SupabaseDB
  SupabaseDB --> Realtime[Supabase Realtime subscriptions]
  Realtime --> UserUI
```



## Project file structure (Next.js + App Router)

- `app/`
  - `layout.tsx`
  - `page.tsx` (Home/Feed)
  - `notebook/page.tsx`
  - `album/page.tsx`
  - `drawing/page.tsx`
  - `voice/page.tsx`
  - `capsule/page.tsx`
  - `profile/page.tsx`
  - `share/[token]/page.tsx` (external read-only notebook link)
- `components/`
  - `navigation/BottomNav.tsx`
  - `navigation/SideNav.tsx`
  - `navigation/NavItem.tsx`
  - `cards/NoteCard.tsx`
  - `cards/AlbumCard.tsx`
  - `cards/MediaGrid.tsx`
  - `cards/CapsuleCard.tsx`
  - `toasts/RealtimeToast.tsx`
  - `editor/TipTapEditor.tsx`
  - `editor/TipTapToolbar.tsx`
  - `editor/ChecklistItem.tsx`
  - `editor/ReadOnlyTipTap.tsx`
  - `drawing/ExcalidrawBoard.tsx`
  - `drawing/ExportButtons.tsx`
  - `voice/Recorder.tsx`
  - `voice/TranscriptView.tsx`
  - `media/UploadAlbumModal.tsx`
  - `media/MediaUploadZone.tsx`
  - `media/MediaTimeline.tsx`
  - `media/MediaGrid.tsx`
- `lib/`
  - `supabase/client.ts`
  - `supabase/admin.ts`
  - `supabase/rls.ts` (docs/comments only)
  - `auth/enroll.ts` (preflight: capacity + nest membership)
  - `realtime/liveblocks.ts`
  - `tiptap/extensions.ts`
  - `tiptap/collab.ts`
  - `excalidraw/liveblocks.ts`
  - `media/cloudinary.ts`
  - `media/storagePaths.ts`
  - `voice/whisper.ts`
  - `capsules/scheduling.ts`
  - `activity/activityTypes.ts`
- `hooks/`
  - `useNest.ts`
  - `useRealtimeActivity.ts`
  - `useNotebookPresence.ts`
  - `useCapsuleCountdown.ts`
  - `useDailyCheckin.ts`
- `styles/`
  - `globals.css` (Tailwind + theme variables)
  - `theme.ts` (if needed for CSS vars)
- `server/` (server actions / API routes)
  - `actions/createAlbum.ts`
  - `actions/uploadMedia.ts`
  - `actions/createNotebookNote.ts`
  - `actions/saveNotebookVersion.ts`
  - `actions/exportDrawingAsset.ts`
  - `actions/createShareLink.ts`
- `pages/api/` (if using route handlers instead of server actions)
  - `revalidate` routes as needed
- `middleware.ts`
  - Auth gating + redirect to onboarding/profile

### Recommended dependency set

- Next.js + React
- TailwindCSS
- `framer-motion`
- `@supabase/supabase-js`
- `liveblocks` + `@liveblocks/client` + `@liveblocks/yjs` (and Tiptap collaboration helpers)
- `@tiptap/*`, `y-prosemirror`
- `excalidraw` package/component
- `openai` SDK (server-side via Edge Function / API)
- `cloudinary` SDK
- `zod` for input validation

## Supabase schema (SQL)

Create a SQL migration that includes:

### Core tables

- `profiles` (user profile: display name, avatar color, avatar image)
- `pair_nests` (singleton nest state)
- `nest_members` (links exactly two users to the nest)

### Smart Notebook

- `notebook_notes` (shared/private notes; stores TipTap content snapshot + metadata)
- `notebook_note_versions` (last 10 saves)
- `notebook_share_links` (external read-only token)

### Shared Media Album

- `albums` (named albums)
- `media_items` (uploaded photos/videos with captions + emoji tags + optimized URLs)

### Multiplayer Drawing Board

- `drawing_boards` (saved Excalidraw scene JSON + metadata)
- `drawing_assets` (exports like PNG/PDF for embedding)

### Voice Notes + Transcription

- `voice_notes` (audio storage path, transcript JSON, and page/album attachments)
- `voice_note_attachments` (polymorphic attachment)

### Time Capsule

- `capsules` (sealed/unsealed state + unlock_at + sealed_message)
- `capsule_payloads` (which note/drawing/media the capsule contains)

### Activity Feed

- `activity_events` (event log with actor + timestamp)

### Daily Check-in (Bonus)

- `daily_checkins` (one row per user per date)

### Security: RLS

- Use RLS policies so:
  - notebook/albums/drawings/voice/capsules are readable/writable only by nest members.
  - private notes + private voice notes only readable by owner.
  - notebook share links allow read-only access via token.
  - capsule payload is readable only when capsule is unsealed (or by nest members, but UI still blurs until unlocked).

### Example SQL (to be finalized in migration)

Include complete CREATE TABLE statements, enums, indexes, and RLS policies.
Also include triggers/constraints to cap versions to the last 10.

## Feature-by-feature implementation plan

### 1) Auth & Profiles (exactly two accounts)

- Client flow:
  - Preflight capacity check before calling `supabase.auth.signUp`.
  - If full, show “This nest is full 🪺”.
- Server enforcement:
  - After signup, an Edge Function/DB trigger attempts to create `nest_members` row.
  - If the nest is already full (2 members), reject and mark user as “rejected/enrolled=false”.
  - Client polls enrollment state; if rejected, display the same message and sign out.
- Avatar color auto-assignment:
  - On profile creation, pick from a curated palette based on user id hash.
- Profile picture:
  - Upload to Supabase Storage (e.g. `profiles/{user_id}`), store public URL.

### 2) Smart Notebook (TipTap + Liveblocks)

- TipTap setup:
  - Bold/italic/headings/lists/checklists.
- Collaboration:
  - Create a Liveblocks room per notebook note.
  - Use Liveblocks Yjs provider to sync document state.
  - Render cursors using collaboration-cursor extension + user avatar color.
- Version history (last 10 saves):
  - Add a “Save snapshot” action OR checkpoint every X seconds when idle.
  - Store serialized TipTap doc in `notebook_note_versions`.
  - Enforce `<=10` versions per note via trigger (delete oldest).
- Private vs shared notes:
  - `visibility` field.
  - Shared: both nest members can edit; Private: only owner.
- Read-only external link:
  - Create `notebook_share_links` token.
  - `app/share/[token]` route renders a read-only TipTap view (no collaboration writes).
  - RLS uses token to allow select.

### 3) Shared Media Album

- Albums:
  - Create album name; list albums for the nest.
- Uploads:
  - Direct upload to Supabase Storage.
  - Store item metadata in `media_items`.
  - Edge Function listens to upload completion (or client calls an RPC) to upload optimized versions to Cloudinary and writes back optimized URLs.
- Captions + emoji tags:
  - Caption text.
  - Emoji tags stored as `text[]` or JSON.
- Grid/timeline view toggle:
  - Grid uses CSS grid; timeline uses vertical list with timestamps.

### 4) Multiplayer Drawing Board (Excalidraw + Liveblocks)

- Embedded Excalidraw:
  - One board room per `drawing_board`.
  - Use Liveblocks collaboration integration.
- Export:
  - UI buttons to export as PNG/PDF.
  - Upload export asset to Supabase Storage.
  - Save `drawing_assets` row linking export to board + timestamp.
- Embed drawing inside notebook page:
  - Create TipTap embed node that references `drawing_assets`.
  - Add UI “Insert latest drawing” from drawing board.

### 5) Voice Notes + Transcription

- Recording:
  - Request mic permission.
  - Record audio in-browser and upload to Supabase Storage.
- Transcription:
  - Trigger Edge Function after upload:
    - Call OpenAI Whisper with word timestamps enabled.
    - Store transcript JSON with word-level timings.
- Transcript interaction:
  - Render transcript as tappable words.
  - On tap, seek audio to `start` time and optionally highlight current word.
- Attach to notebook page or album:
  - Allow selecting target entity.
  - Store attachments in `voice_note_attachments`.

### 6) Time Capsule

- Create capsule:
  - Choose payload type: notebook note, drawing export, or media photos.
  - Set `unlock_at` and sealed_message.
- Sealed state behavior:
  - UI shows blurred content + locked overlay.
  - Show countdown timer client-side.
- Unlock:
  - Vercel Cron hits an API/Edge Function to find capsules where `unlock_at <= now()` and `status=sealed`.
  - Update `status=unsealed` and create an `activity_events` record.
  - UI subscribes to `activity_events` and shows a toast for both users.

### 7) Activity Feed

- Realtime subscription:
  - Subscribe to `activity_events` for nest.
- Event types:
  - `note_edited`, `photo_added`, `capsule_unsealed`, `drawing_saved`, `voice_note_added`.
- Avatar rendering:
  - Use `profiles.avatar_color`.

### 8) Daily Check-in (Bonus)

- Daily prompt:
  - Fixed prompts array or admin-managed list.
- Each user answers privately:
  - `daily_checkins` row per user per date.
- Reveal:
  - For current user, show both answers when `now >= localMidnight(date+1)`.
  - Use stored timezone offset or saved timezone string.
- Archive:
  - Browse previous dates.

## Implementation milestones (order matters)

1. Next.js + Tailwind theme + navigation (warm two-column desktop, bottom nav mobile)
2. Supabase schema + RLS + realtime wiring + Auth enrollment enforcement
3. Notebook (TipTap) + Liveblocks collaboration + cursors
4. Notebook versioning + share links (read-only page)
5. Media albums (upload, optimize, grid/timeline)
6. Excalidraw multiplayer + exports + notebook embeds
7. Voice recording + Whisper transcription + interactive transcript
8. Time capsule (seal UI + cron unseal + realtime feed)
9. Activity feed polish + Daily check-in
10. Accessibility + mobile touch target pass + dark mode pass

## Deliverables

- Full codebase scaffold with the above structure.
- Supabase migrations with complete schema + RLS + indexes.
- Env var guide + local dev steps.
- README with step-by-step setup and run commands.
- Smoke test checklist for each major feature.

