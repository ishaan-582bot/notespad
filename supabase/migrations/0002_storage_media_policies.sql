-- Storage buckets + RLS for NestPad uploads

-- Create buckets (id is what the client uses: supabase.storage.from('<id>'))
insert into storage.buckets (id, name, public)
values
  ('media', 'media', true),
  ('profiles', 'profiles', false)
on conflict (id) do nothing;

-- Ensure RLS is enabled on storage.objects
alter table storage.objects enable row level security;

-- Allow nest members to read media/profiles objects.
drop policy if exists nestpad_media_objects_select on storage.objects;
create policy nestpad_media_objects_select
on storage.objects
for select
using (
  bucket_id in ('media', 'profiles')
  and public.nestpad_is_member()
);

-- Allow nest members to upload to media/profiles objects.
drop policy if exists nestpad_media_objects_insert on storage.objects;
create policy nestpad_media_objects_insert
on storage.objects
for insert
with check (
  bucket_id in ('media', 'profiles')
  and public.nestpad_is_member()
);

