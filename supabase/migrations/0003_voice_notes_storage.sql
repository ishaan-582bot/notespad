-- Voice notes storage bucket + policies
-- This bucket stores audio files recorded by nest members.

insert into storage.buckets (id, name, public)
values ('voice_notes', 'voice_notes', true)
on conflict (id) do nothing;

-- Allow nest members to read voice note audio files
drop policy if exists nestpad_voice_notes_objects_select on storage.objects;
create policy nestpad_voice_notes_objects_select
on storage.objects
for select
using (
  bucket_id = 'voice_notes'
  and public.nestpad_is_member()
);

-- Allow nest members to upload voice note audio files
drop policy if exists nestpad_voice_notes_objects_insert on storage.objects;
create policy nestpad_voice_notes_objects_insert
on storage.objects
for insert
with check (
  bucket_id = 'voice_notes'
  and public.nestpad_is_member()
);

-- Allow nest members to delete their own voice note audio files
drop policy if exists nestpad_voice_notes_objects_delete on storage.objects;
create policy nestpad_voice_notes_objects_delete
on storage.objects
for delete
using (
  bucket_id = 'voice_notes'
  and public.nestpad_is_member()
);
